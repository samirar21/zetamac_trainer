import type { ReactNode } from 'react';
import { plural } from '../kit/kit';

/**
 * Progress, Leaderboard and Data while their code or their numbers are still on the way: the title, the statement and the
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

export function LeaderboardShell() {
  return (
    <div className="page bands" aria-busy="true">
      <LeaderboardHead>
        <YouOutline />
      </LeaderboardHead>
      <section aria-hidden="true">
        <div className="lb-bar">
          <div className="hold lb-tabs" />
          <div className="hold lb-tabs" />
        </div>
        <ListOutline />
      </section>
    </div>
  );
}

/** What the page is, and next to it the player's own part. */
export function LeaderboardHead({ children }: { children: ReactNode }) {
  return (
    <header className="lb-head">
      <div>
        <h1 className="h1">Leaderboard</h1>
        <p className="lead page-lead">Each player’s best 2-minute Classic round. Keyboard and phone rounds have separate lists.</p>
      </div>
      {children}
    </header>
  );
}

/** What the player's own part was last time, so its outline has the right height and the list below doesn't jump. */
const YOU = 'zt.leaderboardBox';
export const rememberYou = (was: 'out' | 'join' | 'in') => localStorage.setItem(YOU, was);
export function YouOutline() {
  return <div className="hold lb-you" data-was={localStorage.getItem(YOU) ?? undefined} aria-hidden="true" />;
}

/** Rows of a list that is still on its way. */
export function ListOutline() {
  return (
    <div className="lb-outline" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className="hold" />
      ))}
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
