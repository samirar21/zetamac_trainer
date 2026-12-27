import type { CSSProperties, ReactNode } from 'react';
import type { Shape } from '../shape';

interface Props {
  shape: Shape;
  time: ReactNode;
  score: ReactNode;
  problem: ReactNode;
  /** Between rounds only: the player's best at this kind of round, and what they are slowest on. */
  own?: { best: ReactNode; slowest: ReactNode };
}

/** The scoreboard above the problem. Seconds, Score and the problem stay where they are when a round starts. */
export function Board({ shape, time, score, problem, own }: Props) {
  const cell = (name: string, value: ReactNode, cls?: string) => (
    <div className={cls}>
      <dt>{name}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <div className="board" style={{ '--pd': shape.problem, '--ad': shape.answer } as CSSProperties}>
      <dl className={`meter ${own ? 'has-own' : ''}`}>
        {cell('Seconds', time)}
        {own && cell('Best', own.best)}
        {own && cell('Slowest on', own.slowest, 'meter-slow')}
        {cell('Score', score)}
      </dl>
      {problem}
    </div>
  );
}
