import { useRef, type CSSProperties } from 'react';
import { ease, useScene, useTween } from '../motion';

const BANDS = [
  { from: 0, range: 'Under 40', name: 'Building the basics' },
  { from: 40, range: '40\u201354', name: 'Solid baseline' },
  { from: 55, range: '55\u201369', name: 'Competitive' },
  { from: 70, range: '70\u201399', name: 'Excellent' },
  { from: 100, range: '100+', name: 'Elite' },
];
const FIRST_SCORE = 23;
const END = 125;
/** Position along the line, 0 to 1. The stylesheet lays it out across on wide screens and down on phones. */
const at = (n: number) => ({ '--p': Math.min(n, END) / END }) as CSSProperties;

/**
 * Score ranges as one thick bar in five steps of blue. On the first look the bar draws itself, then the marker runs from my first
 * score to the player's best, counting as it goes. With no best yet, my first score slides into place; its number
 * is a fact, so it never counts.
 */
export function ScoreScale({ best }: { best: number | null }) {
  const [ref, scene] = useScene<HTMLDivElement>('scale');
  const runner = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLElement>(null);
  const trail = useRef<HTMLDivElement>(null);
  const goal = best ?? FIRST_SCORE;
  const start = best !== null && best > FIRST_SCORE ? FIRST_SCORE : 0;
  useTween(scene === 'play', 1700, 700, (t) => {
    const n = start + (goal - start) * ease(t);
    // Transforms only: percentages of the runner, which is as long as the line.
    runner.current?.style.setProperty('--shift', `${((Math.min(n, END) - Math.min(goal, END)) / END) * 100}%`);
    trail.current?.style.setProperty('--fill', String(goal === start ? 1 : (n - start) / (goal - start)));
    if (count.current) count.current.textContent = String(Math.round(n));
  });
  // Two marks close together: each label hangs on its outer side ("flip" = left on wide screens, above on phones).
  const flips = best === null || best < FIRST_SCORE || best > END - 15;
  const mine = (
    <>
      <b>{FIRST_SCORE}</b>my first score
    </>
  );
  return (
    <div ref={ref} className={`is-${scene}`}>
      <div className="scale" aria-hidden="true">
        <div className="scale-bar">
          {BANDS.map((b, i) => (
            <i key={b.from} style={{ flexGrow: (BANDS[i + 1]?.from ?? END) - b.from }} />
          ))}
        </div>
        {BANDS.map((b) => (
          <div key={b.from} className="scale-band" style={at(b.from)}>
            <b>{b.range}</b>
            <span className="quiet">{b.name}</span>
          </div>
        ))}
        {best !== null && (
          <>
            <div ref={trail} className="scale-trail" style={{ ...at(start), '--len': (Math.min(best, END) - start) / END } as CSSProperties} />
            <div className={`scale-mark scale-first ${best < FIRST_SCORE ? '' : 'flip'}`} style={at(FIRST_SCORE)}>
              {mine}
            </div>
          </>
        )}
        <div ref={runner} className="scale-runner">
          <div className={`scale-mark ${flips ? 'flip' : ''} ${best !== null ? 'is-own own' : ''}`} style={at(goal)}>
            {best !== null ? (
              <>
                <b ref={count}>{best}</b>your best
              </>
            ) : (
              mine
            )}
          </div>
        </div>
      </div>
      <p className="sr-only">
        {BANDS.map((b) => `${b.range}: ${b.name}`).join('. ')}. My first score was {FIRST_SCORE}.{best !== null && ` Your best is ${best}.`}
      </p>
    </div>
  );
}
