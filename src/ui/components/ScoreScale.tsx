const BANDS = [
  { from: 0, to: 39, range: 'Under 40', name: 'Building the basics' },
  { from: 40, to: 54, range: '40\u201354', name: 'Solid baseline' },
  { from: 55, to: 69, range: '55\u201369', name: 'Competitive' },
  { from: 70, to: 99, range: '70\u201399', name: 'Excellent' },
  { from: 100, to: Infinity, range: '100+', name: 'Elite' },
];
const FIRST_SCORE = 23;
const END = 125;
const at = (n: number) => `${(Math.min(n, END) / END) * 100}%`;

/** Score ranges on one ruled line, with my first score and the player's own best marked. */
export function ScoreScale({ best }: { best: number | null }) {
  // Two marks close together: each label hangs on its outer side.
  const bestFlips = best !== null && (best < FIRST_SCORE || best > END - 15);
  return (
    <>
      <div className="scale" aria-hidden="true">
        <div className="scale-line" />
        {BANDS.map((b) => (
          <div key={b.from} className="scale-band" style={{ left: at(b.from), paddingLeft: b.from ? 8 : 0, borderLeftWidth: b.from ? 2 : 0 }}>
            <b>{b.range}</b>
            <span className="quiet">{b.name}</span>
          </div>
        ))}
        <div className={`scale-mark ${best !== null && best < FIRST_SCORE ? '' : 'flip'}`} style={{ left: at(FIRST_SCORE) }}>
          <b>{FIRST_SCORE}</b>my first score
        </div>
        {best !== null && (
          <div className={`scale-mark is-own own ${bestFlips ? 'flip' : ''}`} style={{ left: at(best) }}>
            <b>{best}</b>your best
          </div>
        )}
      </div>
      <ul className="scale-rows">
        {BANDS.map((b) => (
          <li key={b.from}>
            <b>{b.range}</b>
            <span>{b.name}</span>
            {FIRST_SCORE >= b.from && FIRST_SCORE <= b.to && <span className="mine quiet">{FIRST_SCORE}, my first score</span>}
            {best !== null && best >= b.from && best <= b.to && <span className="own">{best}, your best</span>}
          </li>
        ))}
      </ul>
      {/* The rows are hidden on wide screens, where the drawing is decorative: say the same thing once in text. */}
      <p className="sr-only scale-text">
        {BANDS.map((b) => `${b.range}: ${b.name}`).join('. ')}. My first score was {FIRST_SCORE}.{best !== null && ` Your best is ${best}.`}
      </p>
    </>
  );
}
