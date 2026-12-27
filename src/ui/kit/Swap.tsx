import { useState, type ReactNode } from 'react';

/**
 * Crossfades to new content when `id` changes: the old copy fades out on top of the new one. Only the latest
 * change is ever shown, so quick clicks don't queue up. Nothing plays the first time.
 */
export function Swap({ id, children, block, end }: { id: string | number; children: ReactNode; block?: boolean; /** Old copy is right-aligned (table numbers). */ end?: boolean }) {
  const [now, setNow] = useState<{ id: string | number; node: ReactNode; old: ReactNode; n: number }>({ id, node: children, old: null, n: 0 });
  let cur = now;
  if (now.id !== id) {
    cur = { id, node: children, old: now.node, n: now.n + 1 };
    setNow(cur);
  }
  const Tag = block ? 'div' : 'span';
  return (
    <Tag className={`swap ${end ? 'swap-end' : ''}`}>
      <Tag key={cur.n} className={cur.n ? 'swap-in' : undefined}>
        {children}
      </Tag>
      {cur.n > 0 && (
        <Tag key={`o${cur.n}`} className="swap-out" aria-hidden="true">
          {cur.old}
        </Tag>
      )}
    </Tag>
  );
}
