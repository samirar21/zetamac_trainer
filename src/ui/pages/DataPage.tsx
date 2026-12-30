import { useEffect, useRef, useState } from 'react';
import { counts, solvedCount } from '../../logging/repo';
import { getMeta } from '../../logging/db';
import { clearLocalData } from '../../logging/ownership';
import { attemptsCsv, buildBackup, download, importFile, sessionsCsv } from '../../io/exportImport';
import { getSyncStatus, onSyncStatus, requestSync, syncConfigured, type SyncStatus } from '../../sync/scheduler';
import { authErrorFrom } from '../../sync/authReturn';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { RouteLink } from '../components/RouteLink';
import { Stats } from '../components/PageShell';
import { Button, ReportingButton } from '../kit/Button';
import { Section, plural } from '../kit/kit';
import { keepPage, useKeepPage } from '../../updates';

type Counts = Awaited<ReturnType<typeof counts>>;
type Message = { text: string; ok: boolean };
const when = (t: number) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function DataPage() {
  useKeepPage('view'); // a typed email, a file chooser and messages would be lost, also while the tab is hidden
  const [c, setC] = useState<Counts | null>(null);
  const [solved, setSolved] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus);
  const [imported, setImported] = useState<Message | null>(null);
  const [exportError, setExportError] = useState('');
  const [cleared, setCleared] = useState<Message | null>(null);
  const [asking, setAsking] = useState(false);

  const refresh = () => {
    counts()
      .then((n) => (setC(n), setBlocked(false)))
      .catch(() => setBlocked(true));
    solvedCount()
      .then(setSolved)
      .catch(() => undefined); // counts() reports it
    getMeta<number>('lastSyncAt')
      .then((t) => setLastSync(t ?? null))
      .catch(() => undefined);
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
  const empty = c !== null && c.sessions === 0 && c.attempts === 0;
  const unsaved = !syncConfigured || !c?.unsynced ? '' : signedIn ? `. ${plural(c.unsynced, 'record')} still to upload.` : '. Sign in to keep a copy online.';
  const save = (name: string, make: () => Promise<string>, type: string) => async () => {
    setExportError('');
    try {
      download(name, await make(), type);
    } catch (e) {
      setExportError('That file couldn’t be made. Reload the page and try again.');
      throw e; // the button says so too
    }
  };
  const exports: [string, string, string, () => Promise<void>][] = [
    ['Full backup', 'Everything, in one file you can import on another device.', 'Download JSON', save(`twelvetens-backup-${stamp}.json`, async () => JSON.stringify(await buildBackup()), 'application/json')],
    ['Problems', 'One row for each problem, with every timing.', 'Download problems CSV', save(`twelvetens-problems-${stamp}.csv`, attemptsCsv, 'text/csv')],
    ['Rounds', 'One row for each round: score, type, settings and date.', 'Download rounds CSV', save(`twelvetens-sessions-${stamp}.csv`, sessionsCsv, 'text/csv')],
  ];

  return (
    <div className="page bands">
      <header>
        <h1 className="h1">Data</h1>
        {blocked ? (
          <p className="lead page-lead">This browser is blocking site storage, so rounds can’t be saved. Allow storage for this site, then reload.</p>
        ) : (
          <Stats rounds={c && c.sessions} solved={solved}>
            {empty ? 'Nothing is saved in this browser yet. Play a round, or import a backup below.' : `saved in this browser${unsaved}`}
          </Stats>
        )}
      </header>

      <Section id="account" title="Account">
        <div className="box">{!syncConfigured ? <p>Online sync isn’t set up on this copy of the site. Use a backup file to move your rounds to another device.</p> : signedIn ? <SignedIn status={status} lastSync={lastSync} /> : <SignIn />}</div>
      </Section>

      <Section id="export" title="Export">
        <ul className="rows box">
          {exports.map(([name, what, action, run]) => (
            <li key={name}>
              <div>
                <b id={`exp-${name.split(' ')[0]}`}>{name}</b>
                <span className="quiet">{what}</span>
              </div>
              <ReportingButton label={action} done="Downloaded" failed="Download failed" disabled={empty || blocked} run={run} aria-describedby={`exp-${name.split(' ')[0]}`} />
            </li>
          ))}
        </ul>
        {exportError && (
          <p className="status is-error" role="alert">
            {exportError}
          </p>
        )}
      </Section>

      <Section id="import" title="Import" note="Adds rounds you don’t have yet. Nothing is overwritten.">
        <Importer
          onDone={(m) => {
            setImported(m);
            refresh();
            if (m.ok) requestSync('manual');
          }}
        />
        <p className={`status ${imported?.ok === false ? 'is-error' : ''}`} role="status">
          {imported?.text}
        </p>
      </Section>

      <Section id="clear" title="Clear history" note={signedIn ? 'Removes rounds from this browser. Synced rounds stay online and download again at the next sync.' : 'Deletes every round in this browser for good. Download a backup first if you might want them.'}>
        <div className="box">
          <Button variant="danger" disabled={empty || blocked} onClick={() => setAsking(true)}>
            Clear history
          </Button>
          <p className={`status ${cleared?.ok === false ? 'is-error' : ''}`} role="status">
            {cleared?.text}
          </p>
        </div>
        {asking && (
          <ConfirmDialog
            title="Clear your history?"
            cancel="Keep it"
            confirm="Clear history"
            danger
            onClose={() => setAsking(false)}
            onConfirm={() => {
              clearLocalData()
                .then(() => setCleared({ text: 'History cleared.', ok: true }))
                .catch(() => setCleared({ text: 'Your history couldn’t be cleared. Reload the page and try again.', ok: false }))
                .finally(refresh);
            }}
          >
            {c && `${plural(c.sessions, 'round')} and ${plural(solved ?? c.attempts, 'problem')} will be removed from this browser.`} {signedIn ? 'Synced rounds will download again.' : 'This can’t be undone.'}
          </ConfirmDialog>
        )}
      </Section>
    </div>
  );
}

function Importer({ onDone }: { onDone: (m: Message) => void }) {
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const run = async (f: File | undefined) => {
    if (!f) return;
    const release = keepPage('work');
    try {
      const r = await importFile(f.name, await f.text());
      if (!r.sessions && !r.attempts) return onDone({ text: 'Nothing new in that file. Its rounds are already here, or it isn’t a backup from this site.', ok: true });
      onDone({ text: `Imported ${plural(r.sessions, 'round')} and ${plural(r.attempts, 'problem')}.`, ok: true });
    } catch (err) {
      onDone({ text: err instanceof Error && !(err instanceof SyntaxError) && err.message.length < 90 ? `Nothing was imported. ${err.message}` : 'Nothing was imported. That file isn’t a backup from this site. Choose a JSON or CSV file you downloaded under Export.', ok: false });
    } finally {
      release();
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
      <Button onClick={() => file.current?.click()}>Choose a backup file</Button>
      <p className="drop-hint quiet">or drop one here</p>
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
  const [pending, setPending] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      <p>
        Signed in as <b>{email}</b>.{' '}
        {status.state === 'syncing' ? 'Syncing now.' : status.state === 'error' ? `Sync is paused: ${status.message}` : lastSync ? `Last synced ${when(lastSync)}.` : 'Not synced yet.'}
      </p>
      <div className="actions">
        <Button disabled={status.state === 'syncing'} onClick={() => requestSync('manual')}>
          {status.state === 'syncing' ? 'Syncing…' : 'Sync now'}
        </Button>
        <Button
          disabled={leaving}
          onClick={async () => {
            setLeaving(true);
            const m = await import('../../sync/sync');
            setPending(await m.prepareSignOut());
            setLeaving(false);
          }}
        >
          {leaving ? 'Checking for unsaved rounds…' : 'Sign out'}
        </Button>
      </div>
      {pending !== null && (
        <ConfirmDialog title="Sign out?" cancel="Stay signed in" confirm="Sign out" onClose={() => setPending(null)} onConfirm={() => void import('../../sync/sync').then((m) => m.signOut())}>
          {pending > 0 ? `${plural(pending, 'record')} haven’t uploaded yet and will be deleted from this browser.` : 'Your rounds are saved online and leave this browser until you sign in again.'}
        </ConfirmDialog>
      )}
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
        <label>
          Email
          <input name="email" className="field" type="email" required autoComplete="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <Button type="submit" disabled={busy !== null}>
          {busy === 'email' ? 'Sending…' : 'Email me a sign-in link'}
        </Button>
      </form>
      <Button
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
      </Button>
      <p className={`status ${err ? 'is-error' : ''}`} role="status">
        {err ?? (sent ? `Sent. Open the link in the email to ${sent} on any device.` : 'Rounds you played before signing in are added to your account.')}
      </p>
      <p className="note quiet">
        By signing in you agree to the <RouteLink to="terms">terms</RouteLink> and <RouteLink to="privacy">privacy policy</RouteLink>.
      </p>
    </div>
  );
}
