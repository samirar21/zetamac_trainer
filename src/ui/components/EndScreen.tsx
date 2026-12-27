import { Button } from '../kit/Button';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { calm } from '../motion';
import { categoryLabel } from '../../core/categories';
import { classicScores } from '../../logging/repo';
import { computeWeakness } from '../../analytics/weakness';
import { slowestProblems } from '../../analytics/runSummary';
import { plainLabel } from '../../analytics/verdict';
import { summarizeDrill, type DrillSummary } from '../../drill/summary';
import { saveCarryOver } from '../../drill/reviewStore';
import { drillFor } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { secs } from '../kit/kit';
import type { RunResult } from './GameScreen';
import type { DrillLaunch } from './DrillSetup';

interface Props {
  result: RunResult;
  aborted: boolean;
  drill: DrillLaunch | null;
  onRestart: () => void;
  onReady: () => void;
  onDrill: (spec: FocusSpec) => void;
}

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Score, change from best, the three slowest problems, one main action. Nothing else. */
export function EndScreen({ result, aborted, drill, onRestart, onReady, onDrill }: Props) {
  const { session, attempts } = result;
  const classic = session.mode === 'classic';
  const slow = useMemo(() => slowestProblems(attempts), [attempts]);
  /** Best earlier Classic score on this device; null when there is none, undefined while reading. */
  const [prior, setPrior] = useState<number | null | undefined>(undefined);
  const [drillSummary, setDrillSummary] = useState<DrillSummary | null>(null);

  const drillThese = slow.length ? () => onDrill(drillFor(slow.map((s) => s.key))) : null;

  useEffect(() => {
    // The key that ended the round can still be on its way here when this mounts: ignore it and auto-repeat.
    // Keys on focused controls act on the control.
    const mountedAt = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < mountedAt || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onRestart();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onReady();
      } else if (e.key === 'Enter') {
        const t = e.target as HTMLElement | null;
        if ((t && /^(BUTTON|A|INPUT|SELECT)$/.test(t.tagName)) || window.scrollY > window.innerHeight / 2) return;
        e.preventDefault();
        (drillThese ?? onRestart)();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (!classic || aborted) return;
    let live = true;
    classicScores(session.device)
      .then((all) => {
        const before = all.filter((s) => s.id !== session.id).map((s) => s.score);
        if (live) setPrior(before.length ? Math.max(...before) : null);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [session, classic, aborted]);

  useEffect(() => {
    const cur = drill?.current;
    if (!cur) return;
    void saveCarryOver(cur.source.queue.carryOver()).catch(() => undefined);
    const after = computeWeakness([...cur.history, ...attempts].slice(-3000), { targetMs: cur.targetMs });
    setDrillSummary(summarizeDrill(attempts, cur.before, after));
  }, [drill, attempts]);

  const newBest = classic && !aborted && typeof prior === 'number' && session.score > prior;
  const played = attempts.reduce((t, a) => t + a.elapsedMs, 0) / 1000;
  return (
    <section className="result" aria-label="Result">
      <h1 className="result-score" aria-label={`Score ${session.score}`}>
        <RollingScore value={session.score} />
        {newBest && <span className="best-line" aria-hidden="true" />}
      </h1>
      <p className="lead result-change" role="status">
        {aborted ? (
          `Stopped after ${mmss(played)}, so this round doesn’t count.`
        ) : !classic ? (
          <DrillLine s={drillSummary} custom={session.mode === 'custom'} />
        ) : prior === undefined ? null : prior === null ? (
          'Your first score. The next round is measured against it.'
        ) : session.score > prior ? (
          <>
            <span className="own">New best</span>, {session.score - prior} above your last best of {prior}.
          </>
        ) : session.score === prior ? (
          <>
            Equal to your best of <span className="own">{prior}</span>.
          </>
        ) : (
          <>
            {prior - session.score} below your best of <span className="own">{prior}</span>.
          </>
        )}
      </p>

      <div className="result-slow">
        {slow.length > 0 ? (
          <table className="tbl">
            <thead>
              <tr>
                <th colSpan={2}>Slowest this round</th>
              </tr>
            </thead>
            <tbody>
              {slow.map((s) => (
                <tr key={s.key}>
                  <td className="nowrap">{s.problem}</td>
                  <td className="r own">{secs(s.ms, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No problems solved, so there’s nothing to drill yet.</p>
        )}
        <div className="result-actions">
          {drillThese && (
            <Button variant="primary" shortcut="Enter" onClick={drillThese}>
              Drill these
            </Button>
          )}
          <Button variant={drillThese ? 'secondary' : 'primary'} shortcut="R" onClick={onRestart}>
            Play again
          </Button>
          <Button onClick={onReady}>Back to start</Button>
        </div>
      </div>
    </section>
  );
}

/** The digits roll up to the score, then become plain text. Keys work from the first frame. */
function RollingScore({ value }: { value: number }) {
  const [rolling, setRolling] = useState(() => !calm());
  const digits = String(value).split('');
  useEffect(() => {
    if (!rolling) return;
    const t = window.setTimeout(() => setRolling(false), 520);
    return () => window.clearTimeout(t);
  }, [rolling]);
  if (!rolling) return <>{value}</>;
  return (
    <span className="roll" aria-hidden="true">
      {digits.map((d, i) => (
        <span key={i} className="roll-col">
          <span className="roll-strip" style={{ '--d': d, '--i': digits.length - 1 - i } as CSSProperties}>
            {'0123456789'.split('').map((n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

/** Drills don't compete with the best score; say what moved instead. */
function DrillLine({ s, custom }: { s: DrillSummary | null; custom: boolean }) {
  if (custom) return <>Custom rounds don’t count toward your best score.</>;
  if (!s || !Number.isFinite(s.medianMs)) return <>Drills don’t count toward your best score.</>;
  const faster = s.improved.slice(0, 2).map((r) => plainLabel(r.key, categoryLabel));
  return (
    <>
      Median <span className="own">{secs(s.medianMs)}</span> a problem, target {secs(s.targetMs)}.{faster.length > 0 && ` Faster than before: ${faster.join('; ')}.`}
    </>
  );
}
