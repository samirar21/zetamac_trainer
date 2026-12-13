import { useEffect, useState } from 'react';
import { getSyncStatus, onSyncStatus, type SyncStatus } from '../../sync/scheduler';
import { navigate } from '../router';

export function SyncBadge() {
  const [s, setS] = useState<SyncStatus>(getSyncStatus);
  useEffect(() => onSyncStatus(setS), []);
  const [text, cls] =
    s.state === 'disabled' ? ['local only', 'muted'] :
    s.state === 'signed-out' ? ['local only · sign in to sync', 'muted'] :
    s.state === 'syncing' ? ['syncing…', 'muted'] :
    s.state === 'error' ? ['sync error', 'bad'] :
    ['synced', 'good'];
  return (
    <button className={`sync-badge ${cls}`} onClick={() => navigate('data')} title={s.state === 'error' ? s.message : undefined}>
      {text}
    </button>
  );
}
