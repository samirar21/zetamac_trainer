import { useEffect, useRef, useState } from 'react';
import { counts } from '../../logging/repo';
import { db } from '../../logging/db';
import { attemptsCsv, buildBackup, download, importFile, sessionsCsv } from '../../io/exportImport';
import { getSyncStatus, onSyncStatus, requestSync, syncConfigured, type SyncStatus } from '../../sync/scheduler';

export default function DataPage() {
  const [c, setC] = useState<{ attempts: number; sessions: number; unsynced: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => void counts().then(setC);
  useEffect(() => {
    refresh();
    return onSyncStatus((s) => {
      setStatus(s);
      refresh();
    });
  }, []);

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="page data-page">
      <h1>Data &amp; sync</h1>

      <section className="section">
        <h2>Local data</h2>
        <p>
          {c ? (
            <>
              {c.sessions.toLocaleString()} sessions · {c.attempts.toLocaleString()} logged problems · {c.unsynced.toLocaleString()} records not yet synced
            </>
          ) : (
            'Loading…'
          )}
        </p>
        <p className="muted small">Everything is stored in this browser first (IndexedDB). Sync is optional.</p>
      </section>

      <section className="section">
        <h2>Cloud sync</h2>
        {!syncConfigured ? (
          <p className="muted">
            Sync isn’t configured on this deployment (no Supabase env vars). The app works fully in local-only mode — see the README to enable sync.
          </p>
        ) : (
          <Auth status={status} />
        )}
      </section>

      <section className="section">
        <h2>Backup &amp; export</h2>
        <div className="row">
          <button onClick={async () => download(`zetamac-backup-${stamp}.json`, JSON.stringify(await buildBackup()), 'application/json')}>
            Export JSON (full backup)
          </button>
          <button onClick={async () => download(`zetamac-attempts-${stamp}.csv`, await attemptsCsv(), 'text/csv')}>Export attempts CSV</button>
          <button onClick={async () => download(`zetamac-sessions-${stamp}.csv`, await sessionsCsv(), 'text/csv')}>Export sessions CSV</button>
        </div>
        <div className="row">
          <button onClick={() => fileRef.current?.click()}>Import JSON / CSV…</button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const r = await importFile(f.name, await f.text());
                setMsg(`Imported ${r.sessions} new sessions and ${r.attempts} new problems.`);
                refresh();
                requestSync('manual');
              } catch (err) {
                setMsg(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
              }
            }}
          />
        </div>
        {msg && <p className="small">{msg}</p>}
        <p className="muted small">Imports merge by id: nothing already present is duplicated or overwritten.</p>
      </section>

      <section className="section danger">
        <h2>Reset</h2>
        <button
          className="danger-btn"
          onClick={async () => {
            if (!confirm('Delete ALL local data in this browser? Synced data stays in the cloud and will re-download on the next sync. Export a backup first if unsure.')) return;
            await Promise.all([db.attempts.clear(), db.sessions.clear(), db.reviews.clear(), db.meta.clear()]);
            setMsg('Local data cleared.');
            refresh();
          }}
        >
          Clear local data
        </button>
      </section>
    </div>
  );
}

function Auth({ status }: { status: SyncStatus }) {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    void import('../../sync/sync').then((m) => m.currentEmail()).then(setUserEmail);
  }, [status]);

  const signedIn = status.state === 'idle' || status.state === 'syncing' || (status.state === 'error' && !!status.email);

  if (signedIn || userEmail) {
    return (
      <div>
        <p>
          Signed in as <b>{userEmail ?? ('email' in status ? status.email : '')}</b>.{' '}
          {status.state === 'syncing' && 'Syncing…'}
          {status.state === 'idle' && (status.lastSyncAt ? `Last synced ${new Date(status.lastSyncAt).toLocaleString()}.` : 'Not synced yet.')}
          {status.state === 'error' && <span className="bad">Sync error: {status.message}</span>}
        </p>
        <div className="row">
          <button className="primary" onClick={() => requestSync('manual')}>Sync now</button>
          <button
            onClick={async () => {
              const m = await import('../../sync/sync');
              await m.signOut();
              setUserEmail(null);
            }}
          >
            Sign out
          </button>
        </div>
        <p className="muted small">Syncs automatically on page load and in the background after each run — never during a run.</p>
      </div>
    );
  }

  return (
    <div>
      <p className="muted">Sign in to sync your stats across devices. Local data recorded before signing in is uploaded too.</p>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          setErr(null);
          try {
            const m = await import('../../sync/sync');
            await m.signInWithEmail(email.trim());
            setSent(email.trim());
          } catch (e2) {
            setErr(e2 instanceof Error ? e2.message : String(e2));
          }
        }}
      >
        <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="primary" type="submit">Email me a magic link</button>
        <button
          type="button"
          onClick={async () => {
            setErr(null);
            try {
              const m = await import('../../sync/sync');
              await m.signInWithGoogle();
            } catch (e2) {
              setErr(e2 instanceof Error ? e2.message : String(e2));
            }
          }}
        >
          Sign in with Google
        </button>
      </form>
      {sent && <p className="good small">Check {sent} for the sign-in link. You can open it on any device.</p>}
      {err && <p className="bad small">{err}</p>}
    </div>
  );
}
