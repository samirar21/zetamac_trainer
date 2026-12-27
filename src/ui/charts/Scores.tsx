import { useEffect, useMemo, useRef, useState } from 'react';
import type { TrendPoint } from '../../analytics/dashboard';
import { attemptText } from '../../analytics/runSummary';
import { factKey } from '../../core/categories';
import type { Attempt } from '../../core/types';
import { drillFor } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { fmtMoment } from '../format';
import { Button } from '../kit/Button';
import { Tabs } from '../kit/Tabs';
import { plural, secs } from '../kit/kit';
import { calm, useScene } from '../motion';
import { TrendChart } from './TrendChart';

const RANGES = [
  { id: 10, label: 'Last 10' },
  { id: 30, label: 'Last 30' },
  { id: 0, label: 'All' },
] as const;

/** The score chart with its ranges, and the problems of the round that was opened on it. */
export function Scores({ points, attempts, onDrill }: { points: TrendPoint[]; attempts: readonly Attempt[]; onDrill: (s: FocusSpec) => void }) {
  const [range, setRange] = useState<number>(0);
  const [open, setOpen] = useState<{ id: string; byKey: boolean } | null>(null);
  const [ref, scene] = useScene<HTMLDivElement>('progress:trend');
  const from = range ? Math.max(0, points.length - range) : 0;
  const at = open ? points.findIndex((p) => p.id === open.id) : -1;
  return (
    <>
      {points.length > 10 && <Tabs label="Rounds shown" items={RANGES} value={range} onSelect={setRange} />}
      <div ref={ref} className={`tc-reveal is-${scene}`}>
        <TrendChart points={points} from={from} open={open?.id ?? null} onOpen={(id, byKey) => setOpen({ id, byKey })} />
      </div>
      {at < 0 ? (
        <p className="note quiet">Select a round to see its problems.</p>
      ) : (
        <Round
          key={open!.id}
          n={at + 1}
          point={points[at]}
          attempts={attempts}
          takeFocus={open!.byKey}
          onDrill={onDrill}
          onClose={() => {
            setOpen(null);
            ref.current?.querySelector<SVGElement>('.tc-svg')?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
}

const FIRST = 12;
const TARGETS = 3;

function Round({ n, point, attempts, takeFocus, onDrill, onClose }: { n: number; point: TrendPoint; attempts: readonly Attempt[]; takeFocus: boolean; onDrill: (s: FocusSpec) => void; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const solved = useMemo(() => attempts.filter((a) => a.sessionId === point.id && a.finished && a.timeToCorrectMs !== null).sort((a, b) => b.timeToCorrectMs! - a.timeToCorrectMs!), [attempts, point.id]);
  const slowest = useMemo(() => [...new Set(solved.map(factKey))].slice(0, TARGETS), [solved]);
  useEffect(() => {
    if (takeFocus) ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
  }, [takeFocus]);
  return (
    <section ref={ref} className="box round" tabIndex={-1} aria-labelledby="round-h" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="round-head">
        <div>
          <h3 id="round-h" className="h3">
            Round {n}: <span className="own">{point.score}</span>
          </h3>
          <p className="quiet">
            {fmtMoment(point.t)}, Classic.{solved.length > 0 && ` ${plural(solved.length, 'problem')} solved, slowest first.`}
          </p>
        </div>
        <div className="actions">
          {slowest.length > 0 && (
            <Button onClick={() => onDrill(drillFor(slowest))} aria-label={`Drill the slowest ${slowest.length} of this round`}>
              Drill slowest {slowest.length}
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
      {solved.length === 0 ? (
        <p>The problems of this round aren’t saved in this browser.</p>
      ) : (
        <ol className="round-list">
          {solved.slice(0, all ? undefined : FIRST).map((a) => (
            <li key={a.id}>
              <span className="nowrap">{attemptText(a)}</span>
              <b className={slowest.includes(factKey(a)) ? 'own' : undefined}>{secs(a.timeToCorrectMs!, 1)}</b>
            </li>
          ))}
        </ol>
      )}
      {solved.length > FIRST && !all && <Button onClick={() => setAll(true)}>Show all {solved.length} problems</Button>}
    </section>
  );
}
