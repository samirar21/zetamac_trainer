import { useEffect, useRef, useState } from 'react';
import { counts } from '../../logging/repo';
import { getMeta } from '../../logging/db';
import { clearLocalData } from '../../logging/ownership';
import { attemptsCsv, buildBackup, download, importFile, sessionsCsv } from '../../io/exportImport';
import { getSyncStatus, onSyncStatus, requestSync, syncConfigured, type SyncStatus } from '../../sync/scheduler';
import { Card, Header, Kpi, Shell, vars } from '../console/kit';

type Counts = { attempts: number; sessions: number; unsynced: number };

const int = (v: number) => (Number.isFinite(v) ? Math.round(v).toLocaleString() : '—');

function statusView(s: SyncStatus): { dot: 'good' | 'warn' | 'bad'; label: string; cls: string } {
  switch (s.state) {
    case 'disabled':
      return { dot: 'warn', label: 'Local only', cls: 'status-warn' };
    case 'signed-out':
      return { dot: 'warn', label: 'Signed out', cls: 'status-warn' };
    case 'syncing':
      return { dot: 'good', label: 'Syncing…', cls: 'status-ok' };
    case 'error':
      return { dot: 'bad', label: 'Sync error', cls: 'status-bad' };
    case 'idle':
      return { dot: 'good', label: 'Synced', cls: 'status-ok' };
  }
}

export default function DataPage() {
  const [c, setC] = useState<Counts | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus);
  const [over, setOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
  const sv = statusView(status);

  const doImport = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = await importFile(f.name, await f.text());
      setMsg({ text: `✓ Imported ${r.sessions.toLocaleString()} sessions and ${r.attempts.toLocaleString()} problems`, ok: true });
      refresh();
      requestSync('manual');
    } catch (err) {
      setMsg({ text: `Import failed: ${err instanceof Error ? err.message : String(err)}`, ok: false });
    }
  };

  return (
    <Shell>
      <Header
        dot={sv.dot}
        eyebrow={<>Storage · {syncConfigured ? 'cloud sync available' : 'local-only deployment'}</>}
        title="Data & sync"
        sub="Local-first: every problem is written to this device before anything else. Sync is optional."
      />

      <div className="grid grid-kpi">
        <Kpi delay={200} label="Sessions" value={c?.sessions ?? NaN} format={int} foot="stored on this device" />
        <Kpi delay={260} label="Problems logged" value={c?.attempts ?? NaN} format={int} foot="one row per problem shown" />
        <Kpi
          delay={320}
          label="Pending upload"
          value={c?.unsynced ?? NaN}
          format={int}
          foot={syncConfigured ? 'records not yet in the cloud' : 'sync not configured'}
          chip={c && c.unsynced === 0 && status.state === 'idle' ? <span className="chip up pop">✓ in sync</span> : null}
        />
        <div className="card kpi rise" style={vars({ '--d': '380ms' })}>
          <div className="kpi-foot">
            <span className="kpi-label">Cloud status</span>
          </div>
          <div className={`kpi-text ${sv.cls}`}>{sv.label}</div>
          <div className="kpi-foot">
            <span>{lastSync ? `last sync ${new Date(lastSync).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'never synced'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-data">
        <Card idx="01" title="Cloud sync" delay={440} note="Syncs on page load and in the background after each run, never during a run.">
          {!syncConfigured ? (
            <p className="card-note">
              This deployment has no Supabase environment variables, so the app runs fully in local-only mode. See the README to enable
              sync across your laptop and phone.
            </p>
          ) : (
            <Auth status={status} lastSync={lastSync} />
          )}
        </Card>

        <Card idx="02" title="Backup & export" delay={500} note="Independent of Supabase. Imports merge by id, so nothing is duplicated or overwritten.">
          <div className="actions stagger">
            <button className="action" style={vars({ '--i': 0 })} onClick={async () => download(`zetamac-backup-${stamp}.json`, JSON.stringify(await buildBackup()), 'application/json')}>
              <span className="action-top"><span className="action-title">Full backup</span><span className="badge">JSON</span></span>
              <span className="action-desc">Sessions, every problem and spaced-repetition state.</span>
            </button>
            <button className="action" style={vars({ '--i': 1 })} onClick={async () => download(`zetamac-attempts-${stamp}.csv`, await attemptsCsv(), 'text/csv')}>
              <span className="action-top"><span className="action-title">Problems</span><span className="badge">CSV</span></span>
              <span className="action-desc">One row per problem, for spreadsheets.</span>
            </button>
            <button className="action" style={vars({ '--i': 2 })} onClick={async () => download(`zetamac-sessions-${stamp}.csv`, await sessionsCsv(), 'text/csv')}>
              <span className="action-top"><span className="action-title">Sessions</span><span className="badge">CSV</span></span>
              <span className="action-desc">Scores, modes, settings and dates.</span>
            </button>
          </div>
          <div
            className={`drop ${over ? 'over' : ''}`}
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              void doImport(e.dataTransfer.files[0]);
            }}
          >
            <b>Import</b> — drop a JSON or CSV backup here, or click to choose a file
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              void doImport(f);
            }}
          />
          {msg && <p key={msg.text} className={`notice toast ${msg.ok ? 'status-ok' : 'status-bad'}`}>{msg.text}</p>}
        </Card>
      </div>

      <Card idx="03" title="Danger zone" delay={560} className="danger-card" note="Clears this browser only. Synced data stays in the cloud and re-downloads on the next sync. Export a backup first if unsure.">
        <button
          className="btn-ghost btn-danger"
          onClick={async () => {
            if (!confirm('Delete ALL local data in this browser?')) return;
            await clearLocalData();
            setMsg({ text: 'Local data cleared.', ok: true });
            refresh();
          }}
        >
          Clear local data
        </button>
      </Card>
    </Shell>
  );
}

function Auth({ status, lastSync }: { status: SyncStatus; lastSync: number | null }) {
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
        <dl className="kv">
          <dt>Account</dt>
          <dd>{userEmail ?? ('email' in status ? status.email : '')}</dd>
          <dt>State</dt>
          <dd className={statusView(status).cls}>{status.state === 'error' ? `error — ${status.message}` : statusView(status).label}</dd>
          <dt>Last sync</dt>
          <dd>{lastSync ? new Date(lastSync).toLocaleString() : '—'}</dd>
        </dl>
        <div className="btn-row">
          <button className="btn-glow" onClick={() => requestSync('manual')}>
            {status.state === 'syncing' ? 'Syncing…' : 'Sync now'}
          </button>
          <button
            className="btn-ghost"
            onClick={async () => {
              const m = await import('../../sync/sync');
              const pending = await m.prepareSignOut();
              const warn =
                pending > 0
                  ? `${pending.toLocaleString()} records haven't uploaded yet (offline?) and will be deleted from this browser. Sign out anyway?`
                  : 'Sign out? Your runs are safe in the cloud and will be removed from this browser until you sign in again.';
              if (!confirm(warn)) return;
              await m.signOut();
              setUserEmail(null);
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="card-note">Sign in with your email or Google to save every run to your own private account and see it on any device. Runs you played before signing in are added to your account.</p>
      <form
        className="btn-row"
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
        <input className="field" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-glow" type="submit">Email magic link</button>
      </form>
      <div className="btn-row">
        <button
          className="btn-ghost"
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
          Continue with Google
        </button>
      </div>
      {sent && <p className="notice toast status-ok">✓ Check {sent} for the sign-in link — it works on any device.</p>}
      {err && <p className="notice toast status-bad">{err}</p>}
    </div>
  );
}
