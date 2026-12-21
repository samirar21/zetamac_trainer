import { useEffect, useMemo, useState } from 'react';
import type { Session } from '../../core/types';
import { OPS, OP_SYMBOL } from '../../core/types';
import { categoryLabel } from '../../core/categories';
import { classicScores, recentAttempts } from '../../logging/repo';
import { computeWeakness } from '../../analytics/weakness';
import { leafOpportunities, projectScore } from '../../analytics/dashboard';
import { summarizeRun } from '../../analytics/runSummary';
import { buildVerdict, plainLabel, type Verdict } from '../../analytics/verdict';
import { summarizeDrill, type DrillSummary } from '../../drill/summary';
import { saveCarryOver } from '../../drill/reviewStore';
import { focusPresetFor } from '../../drill/preset';
import type { FocusSpec } from '../../drill/focus';
import { RhythmDial } from '../charts/RhythmDial';
import { hrefOf, navigate } from '../router';
import type { RunResult } from './GameScreen';
import type { DrillLaunch } from './DrillSetup';

interface Props {
  result: RunResult;
  aborted: boolean;
  drill: DrillLaunch | null;
  onRestart: () => void;
  onMenu: () => void;
  onClassic: () => void;
  onDrill: (spec: FocusSpec) => void;
}

interface History {
  prior: number;
  avg: number;
  avgOf: number;
  best: number;
  isPB: boolean;
}

const OP_NAME = { add: 'Addition', sub: 'Subtraction', mul: 'Multiplication', div: 'Division' } as const;
const secs = (ms: number) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(2)}s` : '');
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const minutes = (sec: number) => (sec % 60 === 0 ? plural(sec / 60, 'minute') : `${sec} seconds`);
const longestStall = (s: { stalls: { start: number; end: number }[] }) => Math.max(...s.stalls.map((x) => x.end - x.start));
const signed = (x: number, digits: number) => `${x > 0 ? '+' : x < 0 ? '−' : '±'}${Math.abs(x).toFixed(digits)}`;

export function EndScreen({ result, aborted, drill, onRestart, onMenu, onClassic, onDrill }: Props) {
  const { session } = result;
  const classic = session.mode === 'classic';
  const summary = useMemo(() => summarizeRun(result.attempts), [result.attempts]);
  const [history, setHistory] = useState<History | null | 'none'>(null);
  const [verdict, setVerdict] = useState<Verdict | null | 'none'>(null);
  const [drillSummary, setDrillSummary] = useState<DrillSummary | null>(null);

  useEffect(() => {
    // The key event that ended the run (e.g. Esc) can still be propagating when this mounts: ignore it,
    // and ignore auto-repeat so a held key can’t restart a run. Keys on focused controls act on the control.
    const mountedAt = performance.now();
    const onKey = (e: KeyboardEvent) => {
      if (e.timeStamp < mountedAt || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && e.key !== 'Escape') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onRestart();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onMenu();
      } else if (e.key === 'c' && !classic) {
        e.preventDefault();
        onClassic();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRestart, onMenu, onClassic, classic]);

  // Deltas against this device’s earlier Classic runs (the current one may not be persisted yet).
  useEffect(() => {
    if (!classic || aborted) return;
    let live = true;
    void classicScores(session.device).then((all) => {
      const prior: Session[] = all.filter((s) => s.id !== session.id);
      if (!live) return;
      if (!prior.length) return setHistory('none');
      const last = prior.slice(-10);
      const best = Math.max(...prior.map((s) => s.score));
      setHistory({ prior: prior.length, avg: last.reduce((t, s) => t + s.score, 0) / last.length, avgOf: last.length, best, isPB: session.score > best });
    });
    return () => {
      live = false;
    };
  }, [session, classic, aborted]);

  // Verdict from recent history on this device (never from one run alone).
  useEffect(() => {
    if (aborted || !classic) return;
    let live = true;
    void recentAttempts(4000).then((all) => {
      const mine = [...all.filter((a) => a.device === session.device && a.sessionId !== session.id), ...result.attempts].slice(-2000);
      const p = projectScore(mine);
      const v = p ? buildVerdict(leafOpportunities(p), categoryLabel) : null;
      if (live) setVerdict(v ?? 'none');
    });
    return () => {
      live = false;
    };
  }, [session, result.attempts, aborted, classic]);

  useEffect(() => {
    const cur = drill?.current;
    if (!cur) return;
    void saveCarryOver(cur.source.queue.carryOver());
    const after = computeWeakness([...cur.history, ...result.attempts].slice(-3000), { targetMs: cur.targetMs });
    setDrillSummary(summarizeDrill(result.attempts, cur.before, after));
  }, [drill, result]);

  const h = history && history !== 'none' ? history : null;
  const preset = verdict && verdict !== 'none' ? focusPresetFor(verdict.keys) : null;
  const rawLabel = session.label ?? session.mode;
  const modeLabel = classic ? `Classic, ${minutes(session.durationSec)}` : `${rawLabel[0].toUpperCase()}${rawLabel.slice(1).replace(/(\d)-(\d)/g, '$1–$2')}, ${minutes(session.durationSec)}`;
  const showBreakdown = summary.correctTimes.length >= 3;

  return (
    <div className={`debrief ${aborted ? 'is-stopped' : ''} ${h?.isPB ? 'is-pb' : ''}`}>
      <div className="debrief-grid">
        <div className="d-dial land-3">
          <RhythmDial summary={summary} durationSec={session.durationSec} stopped={aborted} />
          <p className="d-dial-cap">
            Each tick is a correct answer.{' '}
            {summary.stalls.length ? (
              <>
                <span className="down">Amber arcs</span> are gaps over {summary.stallThreshold.toFixed(1)}s; the longest was{' '}
                {longestStall(summary).toFixed(1)}s, ending on {summary.stalls.slice().sort((a, b) => b.end - b.start - (a.end - a.start))[0].problem}.
              </>
            ) : (
              <>No gap between answers was longer than {summary.stallThreshold.toFixed(1)}s.</>
            )}
          </p>
        </div>

        <div className="d-head">
          <p className="d-mode">{modeLabel}</p>
          <div className="d-scorewrap land-1">
            <h1 className="d-score num" aria-label={`Score ${session.score}`}>
              {session.score}
            </h1>
            {h?.isPB && <div className="pb-rule" aria-hidden="true" />}
          </div>
          <div className="d-deltas land-2">
            {aborted ? (
              <p className="d-note">Not counted. You stopped at {Math.floor(summary.elapsedSec / 60)}:{String(Math.floor(summary.elapsedSec % 60)).padStart(2, '0')}, so this run stays out of your averages.</p>
            ) : !classic ? (
              <p className="d-note">{plural(summary.correctTimes.length, 'problem')} solved. Drills don’t count toward your Classic score.</p>
            ) : history === 'none' ? (
              <p className="d-note">Your first Classic run on this device. Deltas start with the next one.</p>
            ) : h ? (
              <>
                {h.isPB ? (
                  <div className="delta">
                    <b className="num up">New personal best</b>
                    <span>
                      previous best <s className="tnum">{h.best}</s>
                    </span>
                  </div>
                ) : null}
                <div className="delta">
                  <b className={`num ${session.score - h.avg > 0.05 ? 'up' : session.score - h.avg < -0.05 ? 'down' : ''}`}>{signed(session.score - h.avg, 1)}</b>
                  <span>
                    vs {h.avgOf === 10 ? '10-run average' : `your average over ${plural(h.avgOf, 'run')}`} <span className="tnum">{h.avg.toFixed(1)}</span>
                  </span>
                </div>
                {!h.isPB && (
                  <div className="delta">
                    <b className="num">{session.score === h.best ? '±0' : `−${h.best - session.score}`}</b>
                    <span>
                      {session.score === h.best ? 'equals' : 'to'} your best <span className="tnum">{h.best}</span>
                    </span>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>

        <div className="d-actions land-2">
          <button className="btn btn-primary" onClick={onRestart}>
            Try again <span className="kbd">Enter</span>
          </button>
          {!classic && (
            <button className="btn" onClick={onClassic}>
              Classic <span className="kbd">C</span>
            </button>
          )}
          <a
            className="btn"
            href={hrefOf('dashboard')}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              navigate('dashboard');
            }}
          >
            Progress
          </a>
          <button className="btn" onClick={onMenu}>
            Menu <span className="kbd">Esc</span>
          </button>
        </div>

        <div className="d-body land-3">
          {classic && !aborted && (
            <div className="d-verdict">
              {verdict === null ? (
                <p className="lead t3">Reading your recent runs…</p>
              ) : verdict === 'none' ? (
                <p className="lead">A few more runs and this line will name what costs you the most points.</p>
              ) : (
                <>
                  <p className="lead">
                    {verdict.subject[0].toUpperCase() + verdict.subject.slice(1)} {verdict.verb} you about{' '}
                    <b className="num down">{verdict.points.toFixed(1)} points</b> a run.
                  </p>
                  {preset && (
                    <button className="link" onClick={() => onDrill(preset)}>
                      Drill this
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {drillSummary && <DrillSummaryView s={drillSummary} />}

          {showBreakdown && (
            <div className="d-tables">
              <table className="tbl">
                <thead>
                  <tr>
                    <th colSpan={2}>This run</th>
                    <th className="r">Solved</th>
                    <th className="r">Median</th>
                  </tr>
                </thead>
                <tbody>
                  {OPS.filter((op) => session.settings.ops[op] && summary.ops[op].n > 0).map((op) => (
                    <tr key={op}>
                      <td className="op">{OP_SYMBOL[op]}</td>
                      <td>{OP_NAME[op]}</td>
                      <td className="r">{summary.ops[op].n}</td>
                      <td className="r">{secs(summary.ops[op].medianMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Slowest this run</th>
                    <th className="r">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.slowest.map((s, i) => (
                    <tr key={i}>
                      <td className="problem">
                        {s.problem} = {s.answer}
                      </td>
                      <td className={`r num ${s.ms / 1000 > summary.stallThreshold ? 'down' : 't2'}`}>{(s.ms / 1000).toFixed(1)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DrillSummaryView({ s }: { s: DrillSummary }) {
  return (
    <div className="d-drill">
      <p className="lead">
        Median <b className="num">{secs(s.medianMs)}</b> against a target of <b className="num">{secs(s.targetMs)}</b>
        {s.reviews ? `, with ${plural(s.reviews, 'spaced review')}` : ''}.
        {s.graduated.length > 0 && (
          <>
            {' '}
            Graduated: <b className="up">{s.graduated.map((g) => g.replace(/(\d)-(\d)/g, '$1–$2')).join(', ')}</b>.
          </>
        )}
      </p>
      <div className="d-tables">
        <table className="tbl">
          <thead>
            <tr>
              <th>Faster than before</th>
              <th className="r">Before</th>
              <th className="r">Now</th>
            </tr>
          </thead>
          <tbody>
            {s.improved.length ? (
              s.improved.map((r) => (
                <tr key={r.key}>
                  <td>{plainLabel(r.key, categoryLabel)}</td>
                  <td className="r t2">{secs(r.beforeMs)}</td>
                  <td className="r num up">{secs(r.nowMs)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={3} className="t3">Nothing clearly faster yet. It needs 3 problems in a category.</td>
              </tr>
            )}
          </tbody>
        </table>
        <table className="tbl">
          <thead>
            <tr>
              <th>Still slower than target</th>
              <th className="r">Now</th>
            </tr>
          </thead>
          <tbody>
            {s.stillSlow.length ? (
              s.stillSlow.map((r) => (
                <tr key={r.key}>
                  <td>{plainLabel(r.key, categoryLabel)}</td>
                  <td className="r num down">{secs(r.nowMs)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={2} className="t3">Everything you practised is under target.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

