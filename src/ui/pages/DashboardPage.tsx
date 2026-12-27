import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { categoryLabel } from '../../core/categories';
import type { Attempt, DeviceType, Session } from '../../core/types';
import { OPS, OP_SYMBOL } from '../../core/types';
import { categoryStats, leafOpportunities, opBreakdown, projectScore, scoreTrend, slowestFacts, type TrendPoint } from '../../analytics/dashboard';
import { timesTable } from '../../analytics/timesTable';
import { hintFor } from '../../analytics/hints';
import { buildReport } from '../../analytics/report';
import { ADDSUB_NAMES, plainLabel } from '../../analytics/verdict';
import { MIN_ANSWERS, median } from '../../analytics/stats';
import { focusPresetFor } from '../../drill/preset';
import { drillFor, factName } from '../../drill/around';
import type { FocusSpec } from '../../drill/focus';
import { allSessions, recentAttempts } from '../../logging/repo';
import { TrendChart } from '../charts/TrendChart';
import { TimesKey, TimesTable } from '../charts/TimesTable';
import { heatLimits } from '../charts/heatScale';
import { Failure } from '../components/Failure';
import { navigate } from '../router';
import { loadPrefs, resolveDevice } from '../prefs';
import { openPhoneKeyboard } from '../keyboard';
import { stashIntent } from '../intent';
import { readParam, writeParam } from '../urlState';
import { Button, ReportingButton } from '../kit/Button';
import { Menu } from '../kit/Menu';
import { Swap } from '../kit/Swap';
import { Tabs } from '../kit/Tabs';
import { Section, pct, secs } from '../kit/kit';
import { holdHeight, useFlow } from '../kit/useFlow';
import { useScene } from '../motion';

type DeviceFilter = 'all' | DeviceType;
type ModeFilter = 'all' | 'classic';
const OP_NAME = { add: 'Addition', sub: 'Subtraction', mul: 'Multiplication', div: 'Division' } as const;
const label = (k: string) => plainLabel(k, categoryLabel);

function startClassic() {
  stashIntent({ start: 'classic' });
  navigate('play');
}
function startDrill(spec: FocusSpec) {
  if (loadPrefs().phoneKeyboard) openPhoneKeyboard(); // has to happen inside the tap
  stashIntent({ drill: spec });
  navigate('play');
}
const TABLES_ROUND = (op: 'mul' | 'div'): FocusSpec => ({ kind: 'muldiv', op, factors: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], bMin: 2, bMax: 12 });

export default function DashboardPage() {
  const [raw, setRaw] = useState<{ attempts: Attempt[]; sessions: Session[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [defaultDevice] = useState<DeviceFilter>(() => resolveDevice(loadPrefs().device));
  const [device, setDevice] = useState<DeviceFilter>(() => {
    const d = readParam('device');
    return d === 'desktop' || d === 'mobile' || d === 'all' ? d : defaultDevice;
  });
  const [mode, setMode] = useState<ModeFilter>(() => (readParam('modes') === 'classic' ? 'classic' : 'all'));
  const [windowN, setWindowN] = useState<number>(() => {
    const w = readParam('last');
    return w === '500' ? 500 : w === 'all' ? 0 : 2000;
  });
  const [op, setOp] = useState<'mul' | 'div'>('mul');
  // The controls change at once; the page catches up in the background, straight to the latest choice.
  const picked = useMemo(() => ({ device, mode, windowN, op }), [device, mode, windowN, op]);
  const view = useDeferredValue(picked);
  const page = useRef<HTMLDivElement>(null);
  const pick = <T,>(set: (v: T) => void) => (v: T) => {
    holdHeight(page.current);
    set(v);
  };
  useEffect(() => {
    writeParam('device', device, defaultDevice);
    writeParam('modes', mode, 'all');
    writeParam('last', windowN === 0 ? 'all' : String(windowN), '2000');
  }, [device, mode, windowN, defaultDevice]);

  useEffect(() => {
    Promise.all([recentAttempts(), allSessions()])
      .then(([attempts, sessions]) => setRaw({ attempts, sessions }))
      .catch(() => setFailed(true));
  }, []);

  const data = useMemo(() => {
    if (!raw) return null;
    const { device, mode, windowN } = view;
    const dev = device === 'all' ? undefined : device;
    const filtered = raw.attempts.filter((a) => (!dev || a.device === dev) && (mode === 'all' || a.mode === 'classic'));
    const attempts = windowN ? filtered.slice(-windowN) : filtered;
    const proj = projectScore(attempts);
    // The projection is "what you'd score now": recent Classic problems only (drills over-sample weak facts).
    const recentClassic = raw.attempts.filter((a) => (!dev || a.device === dev) && a.mode === 'classic').slice(-600);
    return {
      attempts,
      dev,
      trend: scoreTrend(raw.sessions, dev),
      ops: opBreakdown(attempts),
      proj,
      projected: projectScore(recentClassic)?.projectedScore,
      opps: proj ? leafOpportunities(proj).slice(0, 6) : [],
      slow: slowestFacts(attempts, 2, 6),
      addsub: categoryStats(attempts).filter((r) => ADDSUB_NAMES[r.key] && r.nTimed >= MIN_ANSWERS).sort((a, b) => b.median - a.median),
    };
  }, [raw, view.device, view.mode, view.windowN]);

  const table = useMemo(() => {
    if (!data) return null;
    const { op } = view;
    const centre = median(data.attempts.filter((a) => a.op === op && a.timeToCorrectMs !== null).map((a) => a.timeToCorrectMs!));
    const t = timesTable(data.attempts, op);
    return { t, limits: heatLimits(Number.isFinite(centre) ? centre : 2000), filled: t.facts.flat().filter((c) => c.n).length };
  }, [data, view.op]);
  const shown = useMemo(() => ({ data, table }), [data, table]);
  useFlow(page, shown);

  if (failed) return <Failure title="Your history couldn’t be read">This browser may be blocking site storage, which happens in some private windows. Allow storage for this site, then reload.</Failure>;
  if (!raw || !data || !table) {
    return (
      <div className="page" aria-busy="true">
        <h1 className="h1">Progress</h1>
        <p className="lead page-lead quiet">Reading your rounds…</p>
      </div>
    );
  }

  const { trend, ops, proj } = data;
  const last = trend[trend.length - 1];
  const any = raw.attempts.length > 0;
  const filled = data.attempts.length > 0;
  const centre = ops.all.median;
  const tableOp = view.op;
  const losing = !proj ? 'locked' : data.opps.length ? 'list' : 'none';

  return (
    <div className="page bands" ref={page}>
      <header>
        <h1 className="h1">Progress</h1>
        <div className="lead page-lead">
          <Swap block id={!filled ? `empty-${any}` : last ? `${trend.length}-${last.avg10}-${last.best}` : 'none'}>
            {!filled ? (any ? 'No rounds match these filters.' : 'Play one round and your times table starts filling in here.') : last ? <Summary n={trend.length} last={last} /> : 'No finished Classic rounds here yet, so there is no score to show.'}
          </Swap>
        </div>
        {any && (
          <div className="filters">
            <Menu label="Played with" value={device} onChange={pick(setDevice)} options={DEVICES} />
            <Menu label="Problems" value={windowN} onChange={pick(setWindowN)} options={WINDOWS} />
            <Menu label="Rounds" value={mode} onChange={pick(setMode)} options={MODES} />
            <ReportingButton
              label="Copy report"
              done="Copied"
              failed="Copy failed"
              run={() => {
                const dev = device === 'all' ? undefined : device;
                return navigator.clipboard.writeText(buildReport(raw.attempts.filter((a) => !dev || a.device === dev), raw.sessions, dev));
              }}
            />
          </div>
        )}
      </header>

      {!filled ? (
        <section aria-label="Times table" data-flow="s:empty">
          <TimesTable table={table.t} op="mul" limits={table.limits} rows={[6, 7, 8]} compact onDrill={startDrill} label="Times table, empty" />
          <div className="actions" style={{ marginTop: 'var(--s4)' }}>
            <Button variant="primary" onClick={startClassic}>
              Start round
            </Button>
          </div>
        </section>
      ) : (
        <>
          <Section id="tables" size="h2" title={tableOp === 'mul' ? 'Times table' : 'Division table'} note={tableOp === 'mul' ? 'Your average seconds for each problem. Select one to drill it.' : 'Rows are what you divide by, columns are the answer. Select a cell to drill it.'}>
            <div className="tt-bar">
              <Tabs label="Table" items={TABLES} value={op} onSelect={pick(setOp)} />
              <TimesKey limits={table.limits} />
            </div>
            <Reveal id="progress:table" className="how-print">
              <TimesTable table={table.t} op={tableOp} limits={table.limits} onDrill={startDrill} label={tableOp === 'mul' ? 'Average seconds per multiplication' : 'Average seconds per division'} />
            </Reveal>
            {table.filled < 90 && (
              <div className="actions" data-flow="fill">
                <Button onClick={() => startDrill(TABLES_ROUND(tableOp))}>Fill in the blanks</Button>
                <span className="quiet">A one-minute round of problems from 2 to 12.</span>
              </div>
            )}
          </Section>

          <Section id="trend" title="Scores">
            {trend.length >= 2 ? (
              <div data-flow="trend:chart">
                <Reveal id="progress:trend" className="tc-reveal">
                  <TrendChart points={trend} />
                </Reveal>
              </div>
            ) : (
              <p data-flow="trend:none">Finish {trend.length ? 'one more Classic round' : 'two Classic rounds'} and your scores are charted here.</p>
            )}
            {Number.isFinite(data.projected) && trend.length >= 2 && (
              <p className="quiet" data-flow="trend:projected">
                At your current speed on each type of problem, a typical round would score{' '}
                <Swap id={Math.round(data.projected!)}>
                  <span className="own">{Math.round(data.projected!)}</span>
                </Swap>
                .
              </p>
            )}
          </Section>

          <Section id="losing" title="Where you lose points" note="Points a round you’d gain by bringing each type down to your median time.">
            {losing === 'locked' ? (
              <p data-flow="losing:locked">Finish a Classic round with at least three problems of each operation to see this.</p>
            ) : losing === 'none' ? (
              <p data-flow="losing:none">No type is slow enough to cost you points. Set a faster target time under Drill to keep improving.</p>
            ) : (
              <>
                <table className="tbl" data-flow="losing:list">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th className="r hide-s">Median</th>
                      <th className="r">Points</th>
                      <th className="act">
                        <span className="sr-only">Drill</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.opps.map((o) => {
                      const spec = focusPresetFor([o.key]);
                      return (
                        <tr key={o.key} data-flow={`losing:${o.key}`}>
                          <td>
                            {label(o.key)}
                            {hintFor(o.key) && <span className="cat-hint">{hintFor(o.key)}</span>}
                          </td>
                          <td className="r hide-s">
                            <Value v={secs(o.medianMs)} />
                          </td>
                          <td className="r own">
                            <Value v={o.points.toFixed(1)} />
                          </td>
                          <td className="act">
                            {spec && (
                              <Button size="row" onClick={() => startDrill(spec)} aria-label={`Drill ${label(o.key)}`}>
                                Drill
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div data-flow="losing:mixed">
                  <Button
                    onClick={() => {
                      stashIntent({ tab: 'drill' });
                      navigate('play');
                    }}
                  >
                    Set up a mixed drill
                  </Button>
                </div>
              </>
            )}
          </Section>

          <div className="two">
            <Section id="slow" title="Slowest problems" note="Seen at least twice.">
              {data.slow.length ? (
                <table className="tbl" data-flow="slow:list">
                  <thead>
                    <tr>
                      <th>Problem</th>
                      <th className="r">Average</th>
                      <th className="act">
                        <span className="sr-only">Drill</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.slow.map((f) => (
                      <tr key={f.key} data-flow={`slow:${f.key}`}>
                        <td className="strong nowrap">{factName(f.key)}</td>
                        <td className="r own">
                          <Value v={secs(f.avgMs, 1)} />
                        </td>
                        <td className="act">
                          <Button size="row" onClick={() => startDrill(drillFor([f.key]))} aria-label={`Drill ${factName(f.key)}`}>
                            Drill
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p data-flow="slow:none">No problem has come up twice yet. Play another round.</p>
              )}
            </Section>

            <Section id="ops" title="Operations" note="Median time, split into thinking and typing.">
              <OpsTable ops={ops} />
            </Section>
          </div>

          <Section id="addsub" title="Addition and subtraction">
            {data.addsub.length ? (
              <table className="tbl" data-flow="addsub:list">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th className="r hide-s">Problems</th>
                    <th className="r">Median</th>
                    <th className="r">Against your median</th>
                  </tr>
                </thead>
                <tbody>
                  {data.addsub.map((r) => {
                    const rel = Math.round((r.median / centre - 1) * 100);
                    return (
                      <tr key={r.key} data-flow={`addsub:${r.key}`}>
                        <td>{ADDSUB_NAMES[r.key]}</td>
                        <td className="r hide-s">
                          <Value v={String(r.n)} />
                        </td>
                        <td className="r">
                          <Value v={secs(r.median)} />
                        </td>
                        <td className="r">
                          <Value v={rel === 0 ? 'the same' : `${Math.abs(rel)}% ${rel > 0 ? 'slower' : 'faster'}`} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p data-flow="addsub:none">Each type needs three solved problems before it is listed. Play another round.</p>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

const DEVICES = [
  ['desktop', 'Keyboard'],
  ['mobile', 'Phone'],
  ['all', 'Both'],
] as const;
const WINDOWS = [
  [500, 'Last 500'],
  [2000, 'Last 2,000'],
  [0, 'All'],
] as const;
const MODES = [
  ['all', 'All rounds'],
  ['classic', 'Classic only'],
] as const;
const TABLES = [
  { id: 'mul', label: 'Multiplication' },
  { id: 'div', label: 'Division' },
] as const;

/** A right-aligned number that crossfades when it changes. */
const Value = ({ v }: { v: string }) => (
  <Swap id={v} end>
    {v}
  </Swap>
);

/** Plays its entrance once, the first time it is reached. */
function Reveal({ id, className, children }: { id: string; className: string; children: ReactNode }) {
  const [ref, scene] = useScene<HTMLDivElement>(id);
  return (
    <div ref={ref} className={`${className} is-${scene}`}>
      {children}
    </div>
  );
}

function Summary({ n, last }: { n: number; last: TrendPoint }) {
  return (
    <>
      {n === 1 ? 'One Classic round so far, scoring ' : n >= 10 ? 'You average ' : `Over ${n} Classic rounds you average `}
      <span className="own">{n === 1 ? last.score : last.avg10.toFixed(1)}</span>
      {n >= 10 && ' over your last 10 Classic rounds'}
      {n > 1 && (
        <>
          . Your best is <span className="own">{last.best}</span>
        </>
      )}
      .
    </>
  );
}

function OpsTable({ ops }: { ops: ReturnType<typeof opBreakdown> }) {
  const max = Math.max(...OPS.map((op) => ops[op].hesitationMedian + ops[op].executionMedian).filter(Number.isFinite), 1);
  return (
    <table className="tbl">
      <thead>
        <tr>
          <th>Operation</th>
          <th className="r">Median</th>
          <th className="r hide-s">Mistakes</th>
          <th>
            <span className="split-key split-think" />
            Thinking <span className="split-key split-type" />
            Typing
          </th>
        </tr>
      </thead>
      <tbody>
        {OPS.filter((op) => ops[op].nTimed > 0).map((op) => (
          <tr key={op} data-flow={`ops:${op}`}>
            <td className="nowrap">
              <b aria-hidden="true">{OP_SYMBOL[op]}</b>&ensp;{OP_NAME[op]}
            </td>
            <td className="r"><Value v={secs(ops[op].median)} /></td>
            <td className="r hide-s"><Value v={pct(ops[op].errorRate)} /></td>
            <td>
              <span className="split" role="img" aria-label={`Thinking ${secs(ops[op].hesitationMedian)}, typing ${secs(ops[op].executionMedian)}`}>
                <i className="split-think" style={{ transform: `scaleX(${ops[op].hesitationMedian / max})` }} />
                <i className="split-type" style={{ transform: `translateX(${(ops[op].hesitationMedian / max) * 100}%) scaleX(${ops[op].executionMedian / max})` }} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

