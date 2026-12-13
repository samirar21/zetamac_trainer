import { useEffect, useState } from 'react';
import type { Session } from '../../core/types';
import { classicScores } from '../../logging/repo';
import { computeWeakness } from '../../analytics/weakness';
import { summarizeDrill, type DrillSummary } from '../../drill/summary';
import { saveCarryOver } from '../../drill/reviewStore';
import type { RunResult } from './GameScreen';
import type { DrillLaunch } from './DrillSetup';
import { fmtMs, fmtPct } from '../format';

interface Props {
  result: RunResult;
  aborted: boolean;
  drill: DrillLaunch | null;
  onRestart: () => void;
  onMenu: () => void;
  onClassic: () => void;
}

export function EndScreen({ result, aborted, drill, onRestart, onMenu, onClassic }: Props) {
  const { session } = result;
  const [history, setHistory] = useState<{ best: number; avg10: number; isPB: boolean; count: number } | null>(null);
  const [summary, setSummary] = useState<DrillSummary | null>(null);

  useEffect(() => {
    // The key event that ended the run (e.g. Esc) can still be propagating when this mounts: ignore it,
    // and ignore auto-repeat so a held key can't restart a run.
    const mountedAt = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < mountedAt || e.repeat) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onRestart();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onMenu();
      } else if (e.key === 'c' && session.mode !== 'classic') {
        e.preventDefault();
        onClassic();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRestart, onMenu, onClassic, session.mode]);

  useEffect(() => {
    if (session.mode !== 'classic' || aborted) return;
    let live = true;
    void classicScores(session.device).then((all) => {
      // The current session may not be persisted yet: merge it in.
      const list: Session[] = all.some((s) => s.id === session.id) ? all : [...all, session];
      const prior = list.filter((s) => s.id !== session.id);
      const best = Math.max(session.score, ...prior.map((s) => s.score));
      const last10 = list.slice(-10);
      const avg10 = last10.reduce((t, s) => t + s.score, 0) / last10.length;
      if (live) setHistory({ best, avg10, isPB: prior.length > 0 && session.score > Math.max(...prior.map((s) => s.score)), count: list.length });
    });
    return () => {
      live = false;
    };
  }, [session, aborted]);

  useEffect(() => {
    const cur = drill?.current;
    if (!cur) return;
    void saveCarryOver(cur.source.queue.carryOver());
    const after = computeWeakness([...cur.history, ...result.attempts].slice(-3000), { targetMs: cur.targetMs });
    setSummary(summarizeDrill(result.attempts, cur.before, after));
  }, [drill, result]);

  return (
    <div className="end">
      <div className="end-score">Score: {session.score}</div>
      {aborted && <div className="muted">Run ended early (Esc) — not counted in score trends.</div>}
      {history && (
        <div className="end-stats">
          {history.isPB && <span className="pb">New personal best!</span>}
          <span>Best: {history.best}</span>
          <span>Avg (last 10): {history.avg10.toFixed(1)}</span>
          <span>Classic runs on {session.device}: {history.count}</span>
        </div>
      )}
      {summary && <DrillSummaryView s={summary} />}
      <div className="end-actions">
        <button className="primary big" onClick={onRestart}>
          Try again <kbd>Enter</kbd>
        </button>
        {session.mode !== 'classic' && (
          <button className="big" onClick={onClassic}>
            Classic <kbd>C</kbd>
          </button>
        )}
        <button className="big" onClick={onMenu}>
          Menu <kbd>Esc</kbd>
        </button>
      </div>
    </div>
  );
}

function DrillSummaryView({ s }: { s: DrillSummary }) {
  return (
    <div className="panel summary">
      <h3>Drill summary</h3>
      <p className="muted">
        {s.correct} solved · median {fmtMs(s.medianMs)} · error rate {fmtPct(s.errorRate)} · {s.reviews} spaced reviews · target {fmtMs(s.targetMs)}
      </p>
      <div className="summary-cols">
        <div>
          <h4>Improved</h4>
          {s.improved.length === 0 ? (
            <p className="muted small">Nothing clearly faster yet (needs ≥3 problems in a category).</p>
          ) : (
            <ul>
              {s.improved.map((r) => (
                <li key={r.key}>
                  {r.label}: {fmtMs(r.beforeMs)} → <b>{fmtMs(r.nowMs)}</b> <span className="good">({r.changePct.toFixed(0)}%)</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h4>Still slow</h4>
          {s.stillSlow.length === 0 ? (
            <p className="muted small">Everything you practised is under target.</p>
          ) : (
            <ul>
              {s.stillSlow.map((r) => (
                <li key={r.key}>
                  {r.label}: <b>{fmtMs(r.nowMs)}</b> <span className="muted">(n={r.n})</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {s.graduated.length > 0 && (
        <p>
          <span className="good">Graduated:</span> {s.graduated.join(', ')}
        </p>
      )}
    </div>
  );
}
