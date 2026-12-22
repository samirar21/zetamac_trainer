import { useEffect, useRef, useState } from 'react';
import { counts } from '../../logging/repo';
import { getMeta } from '../../logging/db';
import { clearLocalData } from '../../logging/ownership';
import { attemptsCsv, buildBackup, download, importFile, sessionsCsv } from '../../io/exportImport';
import { getSyncStatus, onSyncStatus, requestSync, syncConfigured, type SyncStatus } from '../../sync/scheduler';
import { authErrorFrom } from '../../sync/authReturn';
import { RouteLink } from '../components/RouteLink';
import { Page, PageHead, Section, plural } from '../kit/kit';

type Counts = Awaited<ReturnType<typeof counts>>;
const when = (t: number) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function DataPage() {
  const [c, setC] = useState<Counts | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const refresh = () => {
    void counts().then(setC);
    void getMeta<number>('lastSyncAt').then((t) => setLastSync(t ?? null));
  };
  useEffect(() => {
    refresh();
    return onSyncStatus((s) => {
      setStatus(s);
      refresh();
    });
  }, []);

  const stamp = new Date().toISOString().slice(0, 10);
  const signedIn = status.state === 'idle' || status.state === 'syncing' || (status.state === 'error' && !!status.email);

  return (
    <Page className="data">
      <PageHead title="Data">
        <p className="lead t2 data-lead">Every problem is saved in this browser first, before anything else happens. Sign in to keep a private copy in the cloud and use it on any device.</p>
      </PageHead>

      <Section
        id="account"
        title="Account"
        note={syncConfigured ? 'Your runs are private to your account.' : undefined}
        info={syncConfigured ? 'Sync runs when the page loads and in the background after each run, never during one. The database only lets a signed-in account read and write its own rows.' : undefined}
      >
        {!syncConfigured ? (
          <p className="t2">This copy of the app has no cloud sync set up, so everything stays in this browser. Use the backups below to move data between devices.</p>
        ) : signedIn ? (
          <SignedIn status={status} lastSync={lastSync} />
        ) : (
          <SignIn />
        )}
      </Section>

      <Section id="device" title="On this device">
        <dl className="kv">
          <div>
            <dt>Sessions</dt>
            <dd className="num">{c ? c.sessions.toLocaleString() : ''}</dd>
          </div>
          <div>
            <dt>Problems</dt>
            <dd className="num">{c ? c.attempts.toLocaleString() : ''}</dd>
          </div>
          {syncConfigured && (
            <div>
              <dt>Waiting to upload</dt>
              <dd>
                {c ? (
                  c.unsynced === 0 ? (
                    <span className="t2">{signedIn ? 'Nothing, everything is in the cloud' : 'Nothing yet'}</span>
                  ) : (
                    <span className={signedIn ? '' : 't2'}>
                      {plural(c.unsyncedSessions, 'session')} and {plural(c.unsyncedAttempts, 'problem')}
                      {signedIn ? '' : ', uploaded when you sign in'}
                    </span>
                  )
                ) : null}
              </dd>
            </div>
          )}
        </dl>
      </Section>

      <Section id="export" title="Export" note="Files for backups and spreadsheets.">
        <ul className="rows">
          <li>
            <div>
              <p className="row-title">Full backup</p>
              <p className="small t2">JSON with sessions, every problem and spaced-repetition state. Import it on any device.</p>
            </div>
            <button className="btn btn-small" onClick={async () => download(`zetamac-backup-${stamp}.json`, JSON.stringify(await buildBackup()), 'application/json')}>
              Download JSON
            </button>
          </li>
          <li>
            <div>
              <p className="row-title">Problems</p>
              <p className="small t2">CSV, one row per problem shown, with every timing.</p>
            </div>
            <button className="btn btn-small" onClick={async () => download(`zetamac-problems-${stamp}.csv`, await attemptsCsv(), 'text/csv')}>
              Download CSV
            </button>
          </li>
          <li>
            <div>
              <p className="row-title">Sessions</p>
              <p className="small t2">CSV, one row per run: score, mode, device, settings and date.</p>
            </div>
            <button className="btn btn-small" onClick={async () => download(`zetamac-sessions-${stamp}.csv`, await sessionsCsv(), 'text/csv')}>
              Download CSV
            </button>
          </li>
        </ul>
      </Section>

      <Section id="import" title="Import" note="Merges by id: nothing is duplicated or overwritten.">
        <Importer
          onDone={(m) => {
            setMsg(m);
            refresh();
            if (m.ok) requestSync('manual');
          }}
        />
        <p className={`small data-msg ${msg?.ok === false ? '' : 't2'}`} role="status" key={msg?.text ?? ''}>
          {msg?.text}
        </p>
      </Section>

      <Section id="clear" title="Clear this browser" note="Removes local data only.">
        <p className="t2 data-clear-text">{signedIn ? 'Anything already synced stays in the cloud and comes back on the next sync.' : 'You are not signed in, so this deletes your runs for good. Download a backup first.'}</p>
        <button
          className="btn btn-small"
          onClick={async () => {
            if (!confirm(signedIn ? 'Clear all local data in this browser? Synced runs will download again.' : 'Delete all runs stored in this browser? This cannot be undone.')) return;
            await clearLocalData();
            setMsg({ text: 'Local data cleared.', ok: true });
            refresh();
          }}
        >
          Clear local data
        </button>
      </Section>
    </Page>
  );
}

function Importer({ onDone }: { onDone: (m: { text: string; ok: boolean }) => void }) {
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const run = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = await importFile(f.name, await f.text());
      onDone({ text: `Imported ${plural(r.sessions, 'session')} and ${plural(r.attempts, 'problem')}.`, ok: true });
    } catch (err) {
      onDone({ text: `That file couldn’t be imported: ${err instanceof Error ? err.message : String(err)}`, ok: false });
    }
  };
  return (
    <div
      className={`drop ${over ? 'is-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void run(e.dataTransfer.files[0]);
      }}
    >
      <p className="t2 drop-hint">Drop a JSON or CSV backup here, or</p>
      <button className="btn btn-small" onClick={() => file.current?.click()}>
        Choose a backup file
      </button>
      <input
        ref={file}
        type="file"
        accept=".json,.csv,application/json,text/csv"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          void run(f);
        }}
      />
    </div>
  );
}

function SignedIn({ status, lastSync }: { status: SyncStatus; lastSync: number | null }) {
  const [email, setEmail] = useState<string | null>('email' in status ? status.email : null);
  useEffect(() => {
    void import('../../sync/sync').then((m) => m.currentEmail()).then((e) => e && setEmail(e));
  }, [status]);
  const state = status.state === 'syncing' ? 'Syncing now' : status.state === 'error' ? `Paused: ${status.message}` : 'Up to date';
  return (
    <>
      <dl className="kv">
        <div>
          <dt>Signed in as</dt>
          <dd>{email}</dd>
        </div>
        <div>
          <dt>Sync</dt>
          <dd>{state}</dd>
        </div>
        <div>
          <dt>Last synced</dt>
          <dd className="tnum">{lastSync ? when(lastSync) : 'Not yet'}</dd>
        </div>
      </dl>
      <div className="data-actions">
        <button className="btn btn-small" disabled={status.state === 'syncing'} onClick={() => requestSync('manual')}>
          Sync now
        </button>
        <button
          className="link link-quiet"
          onClick={async () => {
            const m = await import('../../sync/sync');
            const pending = await m.prepareSignOut();
            const warn =
              pending > 0
                ? `${plural(pending, 'record')} haven’t uploaded yet (offline?) and will be deleted from this browser. Sign out anyway?`
                : 'Sign out? Your runs are safe in the cloud and leave this browser until you sign in again.';
            if (!confirm(warn)) return;
            await m.signOut();
          }}
        >
          Sign out
        </button>
      </div>
    </>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  // A failed or cancelled sign-in returns here with the reason in the URL: show it once, then clean the URL.
  const [err, setErr] = useState<string | null>(() => authErrorFrom(location.hash, location.search));
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);
  useEffect(() => {
    if (authErrorFrom(location.hash, location.search)) history.replaceState(history.state, '', location.pathname);
  }, []);
  return (
    <div className="signin">
      <form
        className="signin-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          setBusy('email');
          try {
            const m = await import('../../sync/sync');
            await m.signInWithEmail(email.trim());
            setSent(email.trim());
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : String(e2));
          } finally {
            setBusy(null);
          }
        }}
      >
        <label className="sr-only" htmlFor="signin-email">
          Email
        </label>
        <input id="signin-email" name="email" className="field signin-field" type="email" required autoComplete="email" spellCheck={false} placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-primary" type="submit" disabled={busy !== null}>
          {busy === 'email' ? 'Sending…' : 'Email me a sign-in link'}
        </button>
      </form>
      <button
        className="btn"
        disabled={busy !== null}
        onClick={async () => {
          setErr(null);
          setBusy('google');
          try {
            const m = await import('../../sync/sync');
            await m.signInWithGoogle();
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : String(e2));
          } finally {
            setBusy(null); // also covers coming back with the browser's Back button
          }
        }}
      >
        {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
      </button>
      <p className={`small ${err ? '' : 't2'}`} role="status">
        {err ?? (sent ? `Sent. Open the link in the email to ${sent} on any device.` : 'Runs you played before signing in are added to your account.')}
      </p>
      <p className="small t3 inline-links">
        By signing in you agree to the <RouteLink to="terms">terms</RouteLink> and <RouteLink to="privacy">privacy policy</RouteLink>.
      </p>
    </div>
  );
}
