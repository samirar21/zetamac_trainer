import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { DeviceType } from '../../core/types';
import { authErrorFrom } from '../../sync/authReturn';
import { LeaderboardError, account, join, leave, myPlayer, onPosted, places, postRounds, rename, validUsername, type Place, type Player, type Range, type Trouble } from '../../sync/leaderboard';
import { onSyncStatus, syncConfigured } from '../../sync/scheduler';
import { useKeepPage } from '../../updates';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Contact } from '../components/Contact';
import { LeaderboardHead, ListOutline, YouOutline, rememberYou } from '../components/PageShell';
import { fmtDay } from '../format';
import { stashIntent } from '../intent';
import { Button, ButtonLink } from '../kit/Button';
import { Tabs } from '../kit/Tabs';
import { loadPrefs, resolveDevice } from '../prefs';
import { navigate } from '../router';
import { readParam, writeParam } from '../urlState';

const RANGES = [
  { id: 'week', label: 'This week' },
  { id: 'all', label: 'All time' },
] as const;
const DEVICES = [
  { id: 'desktop', label: 'Keyboard' },
  { id: 'mobile', label: 'Phone' },
] as const;
const LIST = { desktop: 'keyboard list', mobile: 'phone list' } as const;
const ON = { desktop: 'on a keyboard', mobile: 'on a phone' } as const;
/** The database sends this many places, plus the player's own when it is lower. */
const TOP = 100;
/** The list doesn't wait longer than this for new rounds to be counted first. */
const POST_WAIT_MS = 4000;

type Who = 'out' | 'failed' | { email: string | null; player: Player | null };
type Answer = Place[] | Trouble;
const troubleIn = (e: unknown): Trouble => (e instanceof LeaderboardError ? e.trouble : 'other');

export default function LeaderboardPage() {
  const [mine] = useState<DeviceType>(() => resolveDevice(loadPrefs().device));
  const [device, setDevice] = useState<DeviceType>(() => {
    const d = readParam('device');
    return d === 'desktop' || d === 'mobile' ? d : mine;
  });
  const [range, setRange] = useState<Range>(() => (readParam('range') === 'all' ? 'all' : 'week'));
  useEffect(() => {
    writeParam('device', device, mine);
    writeParam('range', range, 'week');
  }, [device, range, mine]);

  // Sign-in started here comes back here, with the reason in the address if it failed. Show it once.
  const [signInError] = useState(() => authErrorFrom(location.hash, location.search));
  useEffect(() => {
    if (signInError) history.replaceState(history.state, '', location.pathname);
  }, [signInError]);

  /** undefined while finding out. */
  const [who, setWho] = useState<Who>();
  /** Each list keeps its own answer, so an answer can never show up under another tab. */
  const [lists, setLists] = useState<Record<string, Answer>>({});
  const [missing, setMissing] = useState(!syncConfigured);
  const [turn, setTurn] = useState(0);
  /** The message and its button stay until the new answer is here, so the button keeps the focus. */
  const [retrying, setRetrying] = useState(false);
  const reload = useCallback(() => setTurn((t) => t + 1), []);

  // Who is here. A player's uploaded rounds are counted before any list is read.
  const opened = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    if (missing) return;
    let live = true;
    const set = (w: Who) => live && setWho(w);
    const me = account();
    opened.current = me.then((a) => a && Promise.race([postRounds(), new Promise((r) => setTimeout(r, POST_WAIT_MS))])).catch(() => undefined);
    me.then(async (a) => set(a ? { email: a.email, player: await myPlayer() } : 'out')).catch((e) => {
      if (!live) return;
      if (troubleIn(e) === 'missing') setMissing(true);
      else set(troubleIn(e) === 'signed-out' ? 'out' : 'failed');
    });
    return () => {
      live = false;
    };
  }, [turn, missing]);

  const key = `${device}-${range}`;
  useEffect(() => {
    if (missing) return;
    let live = true;
    const set = (a: Answer) => {
      if (!live) return;
      setRetrying(false);
      setLists((all) => ({ ...all, [key]: a }));
    };
    opened.current
      .then(() => places(device, range))
      .then(set)
      .catch((e) => (troubleIn(e) === 'missing' ? live && setMissing(true) : set(troubleIn(e))));
    return () => {
      live = false;
    };
  }, [key, device, range, turn, missing]);

  // Signing in or out, here or in another tab, changes whose row is whose.
  const known = useRef<Who | undefined>(undefined);
  known.current = who;
  useEffect(
    () =>
      onSyncStatus((s) => {
        const was = known.current;
        if (!was || was === 'failed' || s.state === 'disabled') return;
        const now = 'email' in s ? s.email : undefined;
        if (now === (was === 'out' ? undefined : was.email)) return;
        setWho(undefined);
        setLists({});
        reload();
      }),
    [reload],
  );
  useEffect(() => onPosted(reload), [reload]);
  useEffect(() => {
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, [reload]);

  /** Joining, renaming and leaving change every list. */
  const changed = (player: Player | null) => {
    setWho((w) => (typeof w === 'object' ? { ...w, player } : w));
    setLists({});
    reload();
  };

  if (missing) {
    return (
      <div className="page bands">
        <LeaderboardHead>
          <div className="box lb-you">
            <h2 className="h3">Not available yet</h2>
            <p>The leaderboard isn’t set up on this copy of the site. Your own rounds and Progress work as usual.</p>
          </div>
        </LeaderboardHead>
      </div>
    );
  }

  const answer = lists[key];
  const failed = typeof answer === 'string' ? answer : null;
  const rows = Array.isArray(answer) ? answer : null;
  const player = typeof who === 'object' ? who.player : null;
  const listed = player && !player.hidden;
  const own = rows?.find((r) => r.isMe);

  return (
    <div className="page bands">
      <LeaderboardHead>
        {who === 'failed' ? (
          // The same cause as the list's error: one message is enough.
          !failed && (
            <div className="box lb-you">
              <p>We couldn’t check whether you’ve joined.</p>
              <Button onClick={reload}>Try again</Button>
            </div>
          )
        ) : (
          <You who={who} signInError={signInError} onChange={changed} onSignedOut={reload} />
        )}
      </LeaderboardHead>

      <section aria-label="Rankings" aria-busy={!answer}>
        <div className="lb-bar">
          <Tabs label="Period" items={RANGES} value={range} onSelect={setRange} />
          <Tabs label="Played on" items={DEVICES} value={device} onSelect={setDevice} />
        </div>
        {listed && !failed && rows?.length !== 0 && (
          <p className="lb-place" role="status">
            {own ? (
              <>
                You’re ranked <span className="own">{own.rank.toLocaleString()}</span> with a score of <span className="own">{own.score}</span>.
              </>
            ) : (
              rows && <NoRound device={device} range={range} />
            )}
          </p>
        )}
        {rows ? (
          <div className="swap-in" key={key}>
            {rows.length ? (
              <>
                <List rows={rows} caption={`Best Classic rounds ${ON[device]}, ${range === 'week' ? 'last 7 days' : 'all time'}`} />
                {rows.some((r) => !r.isMe) && (
                  <p className="note quiet lb-report">
                    To report a username, contact <Contact />.
                  </p>
                )}
              </>
            ) : (
              <div className="lb-note">
                <p className="lead">{`Nobody is on the ${LIST[device]} ${range === 'week' ? 'this week' : 'yet'}.`}</p>
                {listed ? (
                  device === mine ? (
                    <Button
                      variant="primary"
                      onClick={() => {
                        stashIntent({ start: 'classic' });
                        navigate('play');
                      }}
                    >
                      Start round
                    </Button>
                  ) : (
                    <p>Finish a Classic round {ON[device]} to be first.</p>
                  )
                ) : (
                  !player && <p>Join and your best round takes first place.</p>
                )}
              </div>
            )}
          </div>
        ) : failed ? (
          <div className="lb-note" role="status">
            <p className="lead">{failed === 'offline' ? 'You’re offline, so the rankings can’t be shown. Your saved rounds are not affected.' : 'The rankings couldn’t be loaded. Your saved rounds are not affected.'}</p>
            <Button
              onClick={() => {
                setRetrying(true);
                reload();
              }}
            >
              {retrying ? 'Trying…' : 'Try again'}
            </Button>
          </div>
        ) : (
          <ListOutline />
        )}
      </section>
    </div>
  );
}

function NoRound({ device, range }: { device: DeviceType; range: Range }) {
  return (
    <>
      You’re not on the {LIST[device]} {range === 'week' ? 'this week' : 'yet'}. Finish a Classic round {ON[device]} and it appears here.
    </>
  );
}

function List({ rows, caption }: { rows: Place[]; caption: string }) {
  const last = rows[rows.length - 1];
  // Right after the top 100 there is nothing to skip, so no break.
  const apart = last.isMe && last.rank > TOP + 1 ? last : null;
  const row = (r: Place) => (
    <tr key={r.username} className={r.isMe ? 'own' : undefined}>
      <td className="lb-rank">{r.rank.toLocaleString()}</td>
      <td className="lb-name" translate="no">
        {r.username}
        {r.isMe && <span translate="yes"> (you)</span>}
      </td>
      <td className="r lb-score">{r.score}</td>
      <td className="r lb-date">{fmtDay(r.playedAt)}</td>
    </tr>
  );
  return (
    <table className="tbl lb">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Player</th>
          <th scope="col" className="r">
            Score
          </th>
          <th scope="col" className="r">
            Date
          </th>
        </tr>
      </thead>
      <tbody>{(apart ? rows.slice(0, -1) : rows).map(row)}</tbody>
      {apart && (
        <tbody>
          <tr className="lb-gap">
            <td colSpan={4}>{apart.rank === TOP + 2 ? `Rank ${TOP + 1} isn’t shown` : `Ranks ${TOP + 1} to ${(apart.rank - 1).toLocaleString()} aren’t shown`}</td>
          </tr>
          {row(apart)}
        </tbody>
      )}
    </table>
  );
}

const SAY: Record<Exclude<Trouble, 'missing'>, string> = {
  taken: 'That username is taken. Try another.',
  invalid: 'Use 3 to 16 letters, numbers or underscores.',
  reserved: 'That username can’t be used. Try another.',
  'signed-out': 'You’ve been signed out. Sign in again on the Data page.',
  offline: 'You’re offline. Connect, then try again.',
  unsynced: 'Your rounds couldn’t be uploaded, so you haven’t joined yet. Try again.',
  other: 'That didn’t go through. Try again.',
};

/** The player's own part: how to join, or their name and how to leave. */
function You({ who, signInError, onChange, onSignedOut }: { who: Exclude<Who, 'failed'> | undefined; signInError: string | null; onChange: (p: Player | null) => void; onSignedOut: () => void }) {
  const head = useRef<HTMLHeadingElement>(null);
  const leaveButton = useRef<HTMLButtonElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The control that was used is gone afterwards, so the focus moves to the new heading.
  const settle = (p: Player | null) => {
    setRenaming(false);
    setError('');
    onChange(p);
    requestAnimationFrame(() => head.current?.focus());
  };

  // Leaving failed: the button was disabled meanwhile, which drops the focus.
  useEffect(() => {
    if (error && !busy) leaveButton.current?.focus();
  }, [error, busy]);
  const kind = !who ? null : who === 'out' ? 'out' : who.player ? 'in' : 'join';
  useEffect(() => {
    if (kind) rememberYou(kind);
  }, [kind]);

  if (!who) return <YouOutline />;
  const box = (title: string, children: ReactNode) => (
    <div className="box lb-you">
      <h2 className="h3" ref={head} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </div>
  );
  if (who === 'out') {
    return box(
      'Join the leaderboard',
      <>
        {signInError && (
          <p className="status is-error" role="alert">
            {signInError}
          </p>
        )}
        <p>Sign in and choose a username to appear here. Until you join, other players can’t see your scores.</p>
        <ButtonLink to="data" query="?next=leaderboard">
          Sign in to join
        </ButtonLink>
      </>,
    );
  }
  const { player } = who;
  if (!player) {
    return box(
      'Join the leaderboard',
      <>
        <p>Your username, your best Classic scores and when you played them become public, listed under keyboard or phone. Classic rounds you’ve already played count too. You can leave at any time.</p>
        <NameForm action="Join leaderboard" busyText="Joining…" primary save={join} onSaved={(username) => settle({ username, hidden: false })} onSignedOut={onSignedOut} />
      </>,
    );
  }
  return box(
    player.hidden ? 'Your username isn’t shown' : 'You’ve joined',
    <>
      {player.hidden ? (
        <p>
          <b translate="no">{player.username}</b> was taken off the public lists. To ask why or have it put back, contact <Contact />.
        </p>
      ) : (
        <p>
          Other players see you as <b translate="no">{player.username}</b>.
        </p>
      )}
      {renaming ? (
        <NameForm
          action="Save username"
          busyText="Saving…"
          initial={player.username}
          save={rename}
          onSaved={(username) => settle({ ...player, username })}
          onSignedOut={onSignedOut}
          onCancel={() => {
            setRenaming(false);
            requestAnimationFrame(() => head.current?.focus());
          }}
        />
      ) : (
        <div className="actions">
          <Button disabled={busy} onClick={() => (setError(''), setRenaming(true))}>
            Change username
          </Button>
          <Button ref={leaveButton} disabled={busy} onClick={() => (setError(''), setLeaving(true))}>
            {busy ? 'Leaving…' : 'Leave'}
          </Button>
        </div>
      )}
      {error && (
        <p className="status is-error" role="alert">
          {error}
        </p>
      )}
      {leaving && (
        <ConfirmDialog
          title="Leave the leaderboard?"
          cancel="Stay"
          confirm="Leave"
          danger
          onClose={() => setLeaving(false)}
          onConfirm={async () => {
            setBusy(true);
            try {
              await leave();
              settle(null);
            } catch (e) {
              const t = troubleIn(e);
              setError(t === 'missing' ? SAY.other : SAY[t]);
              if (t === 'signed-out') onSignedOut();
            } finally {
              setBusy(false);
            }
          }}
        >
          Your username and scores are removed from every list. Your rounds and Progress stay as they are, and you can join again later.
        </ConfirmDialog>
      )}
    </>,
  );
}

function NameForm({ action, busyText, primary, initial = '', save, onSaved, onSignedOut, onCancel }: { action: string; busyText: string; primary?: boolean; initial?: string; save: (name: string) => Promise<void>; onSaved: (name: string) => void; onSignedOut: () => void; onCancel?: () => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useKeepPage(name !== initial ? 'view' : null); // an update must not take away a half-typed name
  useEffect(() => {
    if (onCancel) field.current?.select(); // the form was just asked for
  }, []);
  const fail = (t: Trouble) => {
    setError(t === 'missing' ? SAY.other : SAY[t]);
    field.current?.focus();
  };
  return (
    <form
      className="lb-form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const want = name.trim();
        if (!validUsername(want)) return fail('invalid');
        setError('');
        setBusy(true);
        try {
          await save(want);
          onSaved(want);
        } catch (e2) {
          fail(troubleIn(e2));
          if (troubleIn(e2) === 'signed-out') onSignedOut();
        } finally {
          setBusy(false);
        }
      }}
    >
      <label htmlFor="lb-username">Username</label>
      <input
        ref={field}
        id="lb-username"
        name="username"
        className="field"
        autoComplete="nickname"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={name}
        aria-invalid={error ? true : undefined}
        aria-describedby="lb-rule"
        onChange={(e) => {
          setName(e.target.value);
          setError('');
        }}
      />
      <p id="lb-rule" className={error ? 'note is-error' : 'note quiet'} role={error ? 'alert' : undefined}>
        {error || '3 to 16 letters, numbers or underscores'}
      </p>
      <div className="actions">
        <Button type="submit" variant={primary ? 'primary' : 'secondary'} disabled={busy}>
          {busy ? busyText : action}
        </Button>
        {onCancel && (
          <Button disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
