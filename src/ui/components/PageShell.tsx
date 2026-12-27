import type { ReactNode } from 'react';
import { plural } from '../kit/kit';

/**
 * Progress and Data while their code or their numbers are still on the way: the title, the statement and the
 * bands are already where they will be, so nothing jumps when the real page takes over.
 */
export function ProgressShell() {
  return (
    <div className="page bands" aria-busy="true">
      <header>
        <h1 className="h2">Progress</h1>
        <p className="statement quiet" role="status">
          Reading your rounds…
        </p>
        <div className="hold hold-filters" />
      </header>
      <section aria-hidden="true">
        <div className="hold hold-table" />
      </section>
      <section aria-hidden="true">
        <div className="hold hold-chart" />
      </section>
    </div>
  );
}

export function DataShell() {
  return (
    <div className="page bands" aria-busy="true">
      <header>
        <h1 className="h1">Data</h1>
        <Stats rounds={null} solved={null} />
      </header>
      {['Account', 'Export', 'Import', 'Clear history'].map((t) => (
        <section key={t}>
          <h2 className="h3">{t}</h2>
          <div className="hold hold-box" />
        </section>
      ))}
    </div>
  );
}

/** What is saved here, in two large numbers. null = still counting. */
export function Stats({ rounds, solved, children = 'saved in this browser' }: { rounds: number | null; solved: number | null; /** The line under them. */ children?: ReactNode }) {
  const stat = (n: number | null, one: string, many: string) => {
    const [num, ...words] = (n === null ? `\u2013 ${many}` : plural(n, one, many)).split(' ');
    return (
      <p className="box stat">
        <b>{num}</b> {words.join(' ')}
      </p>
    );
  };
  return (
    <div className="stats" role="status">
      {stat(rounds, 'round', 'rounds')}
      {stat(solved, 'problem solved', 'problems solved')}
      <p className="lead">{children}</p>
    </div>
  );
}
