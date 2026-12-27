import { useEffect, useState } from 'react';
import { getSyncStatus, onSyncStatus, type SyncStatus } from '../../sync/scheduler';
import { ButtonLink } from '../kit/Button';
import { RouteLink } from './RouteLink';

/** Account state in the nav: a "Sign in" button, or a one-word sync state when signed in. */
export function AccountLink() {
  const [s, setS] = useState<SyncStatus>(getSyncStatus);
  useEffect(() => onSyncStatus(setS), []);
  if (s.state === 'disabled') return null;
  if (s.state === 'signed-out') {
    return (
      <ButtonLink to="data" size="row">
        Sign in
      </ButtonLink>
    );
  }
  const text = s.state === 'syncing' ? 'Syncing' : s.state === 'error' ? 'Sync paused' : 'Synced';
  const title = s.state === 'error' ? s.message : 'email' in s && s.email ? `Signed in as ${s.email}` : undefined;
  return (
    <span className="nav-account" title={title}>
      <RouteLink to="data">{text}</RouteLink>
    </span>
  );
}
