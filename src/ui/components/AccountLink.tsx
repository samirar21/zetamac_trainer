import { useEffect, useState } from 'react';
import { getSyncStatus, onSyncStatus, type SyncStatus } from '../../sync/scheduler';
import { hrefOf, navigate } from '../router';

/** Quiet account state in the nav: a "Sign in" link, or a one-word sync state when signed in. */
export function AccountLink() {
  const [s, setS] = useState<SyncStatus>(getSyncStatus);
  useEffect(() => onSyncStatus(setS), []);
  if (s.state === 'disabled') return null;
  const text = s.state === 'signed-out' ? 'Sign in' : s.state === 'syncing' ? 'Syncing' : s.state === 'error' ? 'Sync paused' : 'Synced';
  const title = s.state === 'error' ? s.message : 'email' in s && s.email ? `Signed in as ${s.email}` : undefined;
  return (
    <a
      className={`nav-account ${s.state === 'signed-out' ? 'is-cta' : ''}`}
      href={hrefOf('data')}
      title={title}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        navigate('data');
      }}
    >
      {text}
    </a>
  );
}
