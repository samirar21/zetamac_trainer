import { useEffect, useMemo, useState } from 'react';
import { categoryLabel } from '../../core/categories';
import type { Attempt, DeviceType, Session } from '../../core/types';
import { OPS, OP_SYMBOL } from '../../core/types';
import { categoryStats, leafOpportunities, opBreakdown, projectScore, scoreTrend, slowestFacts } from '../../analytics/dashboard';
import { timesTable } from '../../analytics/timesTable';
import { hintFor } from '../../analytics/hints';
import { buildReport } from '../../analytics/report';
import { ADDSUB_NAMES, plainLabel } from '../../analytics/verdict';
import { median } from '../../analytics/stats';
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
import { Section, pct, secs } from '../kit/kit';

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
  const [copied, setCopied] = useState('');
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
      addsub: categoryStats(attempts).filter((r) => ADDSUB_NAMES[r.key] && r.nTimed >= 5).sort((a, b) => b.median - a.median),
    };
  }, [raw, device, mode, windowN]);

  const table = useMemo(() => {
    if (!data) return null;
    const centre = median(data.attempts.filter((a) => a.op === op && a.timeToCorrectMs !== null).map((a) => a.timeToCorrectMs!));
    const t = timesTable(data.attempts, op);
    return { t, limits: heatLimits(Number.isFinite(centre) ? centre : 2000), filled: t.facts.flat().filter((c) => c.n).length };
  }, [data, op]);

  if (failed) return <Failure title="Your history couldn’t be read">This browser may be blocking site storage, which happens in some private windows. Allow storage for this site, then reload.</Failure>;
  if (!raw || !data || !table) {
    return (
      <div className="page" aria-busy="true">
        <h1 className="h1">Progress</h1>
        <p className="lead page-lead quiet">Reading your rounds…</p>
      </div>
    );
  }

  const copyReport = async () => {
    const text = buildReport(raw.attempts.filter((a) => !data.dev || a.device === data.dev), raw.sessions, data.dev);
    try {
      await navigator.clipboard.writeText(text);
      setCopied('Report copied.');
    } catch {
      const { download } = await import('../../io/exportImport');
      download('zetamac-report.txt', text, 'text/plain');
      setCopied('Report downloaded.');
    }
    window.setTimeout(() => setCopied(''), 4000);
  };

  const { trend, ops, proj } = data;
  const last = trend[trend.length - 1];
  const any = raw.attempts.length > 0;
  const centre = ops.all.median;

  const filters = any && (
    <div className="filters">
      <label>
        Played with
        <select className="select" value={device} onChange={(e) => setDevice(e.target.value as DeviceFilter)}>
          <option value="desktop">Keyboard</option>
          <option value="mobile">Phone</option>
          <option value="all">Both</option>
        </select>
      </label>
      <label>
        Problems
        <select className="select" value={windowN} onChange={(e) => setWindowN(+e.target.value)}>
          <option value={500}>Last 500</option>
          <option value={2000}>Last 2,000</option>
          <option value={0}>All</option>
        </select>
      </label>
      <label>
        Rounds
        <select className="select" value={mode} onChange={(e) => setMode(e.target.value as ModeFilter)}>
          <option value="all">All rounds</option>
          <option value="classic">Classic only</option>
        </select>
      </label>
      <button className="link" onClick={() => void copyReport()}>
        Copy report
      </button>
      <span role="status" className="quiet">{copied}</span>
    </div>
  );

  if (!data.attempts.length) {
    return (
      <div className="page">
        <h1 className="h1">Progress</h1>
        <p className="lead page-lead">{any ? 'No rounds match these filters.' : 'Play one round and your times table starts filling in here.'}</p>
        {filters}
        <section aria-label="Times table">
          <TimesTable table={table.t} op="mul" limits={table.limits} rows={[6, 7, 8]} compact onDrill={startDrill} label="Times table, empty" />
          <div className="actions" style={{ marginTop: 'var(--s4)' }}>
            <button className="btn btn-main" onClick={startClassic}>
              Start round
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="h1">Progress</h1>
      <p className="lead page-lead">
        {last ? (
          <>
            {trend.length === 1 ? 'One Classic round so far, scoring ' : trend.length >= 10 ? 'You average ' : `Over ${trend.length} Classic rounds you average `}
            <span className="own">{trend.length === 1 ? last.score : last.avg10.toFixed(1)}</span>
            {trend.length >= 10 && ' over your last 10 Classic rounds'}
            {trend.length > 1 && (
              <>
                . Your best is <span className="own">{last.best}</span>
              </>
            )}
            .
          </>
        ) : (
          'No finished Classic rounds here yet, so there is no score to show.'
        )}
      </p>
      {filters}

      <Section id="tables" size="h2" title={op === 'mul' ? 'Times table' : 'Division table'} note={op === 'mul' ? 'Your average seconds for each problem. Select one to drill it.' : 'Rows are what you divide by, columns are the answer. Select a cell to drill it.'}>
        <div className="tt-bar">
          <div className="pick" role="group" aria-label="Table">
            <button type="button" aria-pressed={op === 'mul'} onClick={() => setOp('mul')}>
              Multiplication
            </button>
            <button type="button" aria-pressed={op === 'div'} onClick={() => setOp('div')}>
              Division
            </button>
          </div>
          <TimesKey limits={table.limits} />
        </div>
        <TimesTable key={op} table={table.t} op={op} limits={table.limits} onDrill={startDrill} label={op === 'mul' ? 'Average seconds per multiplication' : 'Average seconds per division'} />
        {table.filled < 90 && (
          <div className="actions">
            <button className="btn" onClick={() => startDrill(TABLES_ROUND(op))}>
              Fill in the blanks
            </button>
            <span className="quiet">A one-minute round of problems from 2 to 12.</span>
          </div>
        )}
      </Section>

      <Section id="trend" title="Scores">
        {trend.length >= 2 ? <TrendChart points={trend} /> : <p>Finish {trend.length ? 'one more Classic round' : 'two Classic rounds'} and your scores are charted here.</p>}
        {Number.isFinite(data.projected) && trend.length >= 2 && (
          <p className="quiet">
            At your current speed on each type of problem, a typical round would score <span className="own">{Math.round(data.projected!)}</span>.
          </p>
        )}
      </Section>

      <Section id="losing" title="Where you lose points" note="Points a round you’d gain by bringing each type down to your median time.">
        {!proj ? (
          <p>Finish a Classic round with at least three problems of each operation to see this.</p>
        ) : data.opps.length ? (
          <>
            <table className="tbl">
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
                    <tr key={o.key}>
                      <td>
                        {label(o.key)}
                        {hintFor(o.key) && <span className="cat-hint">{hintFor(o.key)}</span>}
                      </td>
                      <td className="r hide-s">{secs(o.medianMs)}</td>
                      <td className="r own">{o.points.toFixed(1)}</td>
                      <td className="act">
                        {spec && (
                          <button className="link" onClick={() => startDrill(spec)} aria-label={`Drill ${label(o.key)}`}>
                            Drill
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <button
              className="btn btn-main"
              onClick={() => {
                stashIntent({ tab: 'drill' });
                navigate('play');
              }}
            >
              Set up a mixed drill
            </button>
          </>
        ) : (
          <p>No type is slow enough to cost you points. Set a faster target time under Drill to keep improving.</p>
        )}
      </Section>

      <div className="two" style={{ marginTop: 'var(--s7)' }}>
        <Section id="slow" title="Slowest problems" note="Seen at least twice.">
          {data.slow.length ? (
            <table className="tbl">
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
                  <tr key={f.key}>
                    <td className="strong nowrap">{factName(f.key)}</td>
                    <td className="r own">{secs(f.avgMs, 1)}</td>
                    <td className="act">
                      <button className="link" onClick={() => startDrill(drillFor([f.key]))} aria-label={`Drill ${factName(f.key)}`}>
                        Drill
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>No problem has come up twice yet. Play another round.</p>
          )}
        </Section>

        <Section id="ops" title="Operations" note="Median time, split into thinking and typing.">
          <OpsTable ops={ops} />
        </Section>
      </div>

      <Section id="addsub" title="Addition and subtraction">
        {data.addsub.length ? (
          <table className="tbl">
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
                  <tr key={r.key}>
                    <td>{ADDSUB_NAMES[r.key]}</td>
                    <td className="r hide-s">{r.n}</td>
                    <td className="r">{secs(r.median)}</td>
                    <td className="r">{rel === 0 ? 'the same' : `${Math.abs(rel)}% ${rel > 0 ? 'slower' : 'faster'}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p>Each type needs five solved problems before it is listed. Play another round.</p>
        )}
      </Section>
    </div>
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
          <tr key={op}>
            <td className="nowrap">
              <b aria-hidden="true">{OP_SYMBOL[op]}</b>&ensp;{OP_NAME[op]}
            </td>
            <td className="r">{secs(ops[op].median)}</td>
            <td className="r hide-s">{pct(ops[op].errorRate)}</td>
            <td>
              <span className="split" role="img" aria-label={`Thinking ${secs(ops[op].hesitationMedian)}, typing ${secs(ops[op].executionMedian)}`}>
                <i className="split-think" style={{ width: `${(ops[op].hesitationMedian / max) * 100}%` }} />
                <i className="split-type" style={{ width: `${(ops[op].executionMedian / max) * 100}%` }} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

