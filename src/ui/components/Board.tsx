import type { CSSProperties, ReactNode } from 'react';
import type { Shape } from '../shape';

/** Time and score above the problem. The same block, at the same size, before and during a round. */
export function Board({ shape, time, score, problem }: { shape: Shape; time: ReactNode; score: ReactNode; problem: ReactNode }) {
  return (
    <div className="board" style={{ '--pd': shape.problem, '--ad': shape.answer } as CSSProperties}>
      <dl className="meter">
        <div>
          <dt>Seconds</dt>
          <dd>{time}</dd>
        </div>
        <div>
          <dt>Score</dt>
          <dd>{score}</dd>
        </div>
      </dl>
      {problem}
    </div>
  );
}
