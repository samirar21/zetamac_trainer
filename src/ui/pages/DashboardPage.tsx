import { useEffect, useMemo, useState } from 'react';
import { B_BUCKETS, categoryLabel, isLeafCategory } from '../../core/categories';
import type { Attempt, DeviceType, Session } from '../../core/types';
import { OPS, OP_SYMBOL } from '../../core/types';
import { bucketHeatmap, categoryStats, fullHeatmap, leafOpportunities, opBreakdown, projectScore, scoreTrend, slowestFacts, type TrendPoint } from '../../analytics/dashboard';
import { computeWeakness } from '../../analytics/weakness';
import { hintFor } from '../../analytics/hints';
import { buildReport } from '../../analytics/report';
import { ADDSUB_NAMES, plainLabel } from '../../analytics/verdict';
import { focusPresetFor, stashFocusPreset } from '../../drill/preset';
import { allSessions, recentAttempts } from '../../logging/repo';
import { TrendChart } from '../charts/TrendChart';
import { Heatmap, HeatLegend } from '../charts/Heatmap';
import { fmtDate } from '../format';
import { navigate } from '../router';
import { loadPrefs, resolveDevice } from '../prefs';
import { stashIntent } from '../intent';
import { readParam, writeParam } from '../urlState';
import { Page, PageHead, Section, Seg, pct, plural, secs } from '../kit/kit';

type DeviceFilter = 'all' | DeviceType;
type ModeFilter = 'all' | 'classic';
const OP_NAME = { add: 'Addition', sub: 'Subtraction', mul: 'Multiplication', div: 'Division' } as const;
const label = (k: string) => plainLabel(k, categoryLabel);
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const BUCKET_COLS = B_BUCKETS.map((b) => b.key.replace('-', '–'));

function startClassic() {
  stashIntent({ start: 'classic' });
  navigate('play');
}
function drillThis(keys: string[]) {
  const p = focusPresetFor(keys);
  if (!p) return;
  stashFocusPreset(p);
  stashIntent({ tab: 'focus' });
  navigate('play');
}

export default function DashboardPage() {
  const [raw, setRaw] = useState<{ attempts: Attempt[]; sessions: Session[] } | null>(null);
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
  useEffect(() => {
    writeParam('device', device, defaultDevice);
    writeParam('modes', mode, 'all');
    writeParam('last', windowN === 0 ? 'all' : String(windowN), '2000');
  }, [device, mode, windowN, defaultDevice]);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    void Promise.all([recentAttempts(), allSessions()]).then(([attempts, sessions]) => setRaw({ attempts, sessions }));
  }, []);

  const data = useMemo(() => {
    if (!raw) return null;
    const dev = device === 'all' ? undefined : device;
    const filtered = raw.attempts.filter((a) => (!dev || a.device === dev) && (mode === 'all' || a.mode === 'classic'));
    const attempts = windowN ? filtered.slice(-windowN) : filtered;
    const ops = opBreakdown(attempts);
    const proj = projectScore(attempts);
    // The headline projection is "what you’d score now": recent Classic problems only (drills over-sample weak facts).
    const recentClassic = raw.attempts.filter((a) => (!dev || a.device === dev) && a.mode === 'classic').slice(-600);
    return {
      attempts,
      dev,
      trend: scoreTrend(raw.sessions, dev),
      ops,
      proj,
      projected: projectScore(recentClassic)?.projectedScore,
      opps: proj ? leafOpportunities(proj).slice(0, 8) : [],
      weak: computeWeakness(attempts).categories.filter((c) => isLeafCategory(c.key) && c.n >= 3 && c.weakness > 1.05).slice(0, 5),
      slow: slowestFacts(attempts, 2, 25),
      mulB: bucketHeatmap(attempts, 'mul'),
      mulF: fullHeatmap(attempts, 'mul'),
      divB: bucketHeatmap(attempts, 'div'),
      divF: fullHeatmap(attempts, 'div'),
      addsub: categoryStats(attempts).filter((r) => ADDSUB_NAMES[r.key] && r.nTimed >= 5).sort((a, b) => b.median - a.median),
    };
  }, [raw, device, mode, windowN]);

  const copyReport = async () => {
    if (!raw || !data) return;
    const text = buildReport(raw.attempts.filter((a) => !data.dev || a.device === data.dev), raw.sessions, data.dev);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`Copied ${plural(text.split('\n').length, 'line')}`);
    } catch {
      const { download } = await import('../../io/exportImport');
      download('zetamac-report.txt', text, 'text/plain');
      setCopied('Downloaded report.txt');
    }
    setTimeout(() => setCopied(''), 4000);
  };

  const hasData = !!raw?.attempts.length;
  const tools = (
    <>
      <Seg<DeviceFilter> label="Device" value={device} onChange={setDevice} options={[['desktop', 'Keyboard'], ['mobile', 'Phone'], ['all', 'All']]} />
      {hasData && (
        <>
          <Seg<number> label="Problems analysed" value={windowN} onChange={setWindowN} options={[[500, 'Last 500'], [2000, 'Last 2,000'], [0, 'All time']]} />
          <Seg<ModeFilter> label="Modes" value={mode} onChange={setMode} options={[['all', 'All modes'], ['classic', 'Classic only']]} />
          <button className="btn btn-small" onClick={() => void copyReport()}>
            Copy report
          </button>
        </>
      )}
      <span className="page-tools-status small t2" role="status" key={copied}>
        {copied}
      </span>
    </>
  );

  if (!raw || !data) {
    return (
      <Page>
        <PageHead title="Progress" tools={tools} />
      </Page>
    );
  }

  const { trend, proj } = data;
  const last = trend[trend.length - 1];
  const prior = trend.slice(-20, -10);
  const priorAvg = prior.length >= 5 ? prior.reduce((t, p) => t + p.score, 0) / prior.length : NaN;
  const delta = last ? last.avg10 - priorAvg : NaN;
  const projected = data.projected;
  const pbPoint = last ? trend.find((p) => p.score === last.best) : undefined;
  const centre = data.ops.all.median;
  const needRuns = Math.max(0, 2 - trend.length);
  const deviceName = device === 'all' ? '' : device === 'desktop' ? ' on a keyboard' : ' on a phone';

  return (
    <Page>
      <PageHead title="Progress" tools={tools}>
        {needRuns === 0 && last ? (
          <div className="headline">
            <p className="headline-num num">{last.avg10.toFixed(1)}</p>
            <p className="headline-text lead">
              {trend.length >= 10 ? '10-run average' : `Average of your ${trend.length} Classic runs`}
              {Number.isFinite(delta) && (
                <>
                  , <b className={`num ${delta > 0.05 ? 'up' : delta < -0.05 ? 'down' : ''}`}>{`${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${Math.abs(delta).toFixed(1)}`}</b> on the 10 runs before
                </>
              )}
              . Best <b className="num">{last.best}</b>
              {pbPoint && <> on {fmtDate(pbPoint.t)}</>}
              {Number.isFinite(projected) && (
                <>
                  . Your solve times project <b className="num">{Math.round(projected!)}</b>
                </>
              )}
              .
            </p>
          </div>
        ) : trend.length === 1 ? (
          <div className="headline">
            <p className="headline-num num">{trend[0].score}</p>
            <p className="headline-text lead">Your first Classic run{deviceName}.</p>
          </div>
        ) : null}
      </PageHead>

      {needRuns === 0 ? (
        <TrendChart key={device} points={trend} projected={projected} />
      ) : (
        <div className="ghost-block">
          <TrendChart points={SAMPLE_TREND} ghost />
          <span className="ghost-tag small t3">Sample</span>
          <div className="ghost-cta">
            <div>
              <p className="lead">
                {needRuns === 2 ? 'Two Classic runs' : 'One more Classic run'}
                {deviceName} unlock your trend{trend.length === 0 ? ' and your projected score' : ''}.
              </p>
              <button className="btn btn-primary" onClick={startClassic}>
                Start Classic
              </button>
            </div>
          </div>
        </div>
      )}

      {data.attempts.length === 0 ? (
        <Section id="unlocks" title="What you’ll see here">
          <ul className="unlocks">
            <li>
              <b>After your first Classic run:</b> where you lose points, your operations, and maps of every multiplication and division fact.
            </li>
            <li>
              <b>After a few runs:</b> what to drill next, your slowest facts, and addition and subtraction by category.
            </li>
          </ul>
        </Section>
      ) : (
        <>
      <Section
        id="losing"
        title="Where you lose points"
        note="Points per run you’d gain if this matched your median."
        info="Each category’s median is moved down to your overall median and the Classic projection recomputed: points = 120s ÷ (mean − share × gap) − 120s ÷ mean, weighted by how often the category appears in Classic. Categories need at least 5 timed problems."
      >
        {proj ? (
          data.opps.length ? (
            <table className="tbl tbl-points">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="r">Median</th>
                  <th className="r hide-s">Problems</th>
                  <th className="r">Per run</th>
                  <th className="r">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.opps.map((o) => (
                  <tr key={o.key}>
                    <td>
                      <span className="cat">{label(o.key)}</span>
                      {hintFor(o.key) && <span className="cat-hint">{hintFor(o.key)}</span>}
                    </td>
                    <td className="r">{secs(o.medianMs)}</td>
                    <td className="r t2 hide-s">{o.n}</td>
                    <td className="r num down pts">+{o.points.toFixed(1)}</td>
                    <td className="r">
                      {focusPresetFor([o.key]) && (
                        <button className="link" onClick={() => drillThis([o.key])}>
                          Drill this
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="t2">Nothing is slower than your median by enough to matter. Lower your drill target to keep pushing.</p>
          )
        ) : (
          <Locked text="Unlocks after a finished Classic run, with at least three timed problems of each operation." />
        )}
      </Section>

      <Section id="next" title="What to drill next" note="An adaptive drill gives 70% of its problems to these.">
        {data.weak.length ? (
          <>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Weakest categories</th>
                  <th className="r">Median</th>
                  <th className="r">Errors</th>
                  <th className="r">vs your typical problem</th>
                </tr>
              </thead>
              <tbody>
                {data.weak.map((c) => (
                  <tr key={c.key}>
                    <td>{label(c.key)}</td>
                    <td className="r">{secs(c.medianMs)}</td>
                    <td className="r t2">{pct(c.errorRate)}</td>
                    <td className="r num down">{c.weakness.toFixed(1)}× slower</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="sec-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  stashIntent({ tab: 'drill' });
                  navigate('play');
                }}
              >
                Set up an adaptive drill
              </button>
            </div>
          </>
        ) : (
          <Locked text={data.attempts.length ? 'No clear weak spots yet. Each category needs a few problems first.' : 'Unlocks after your first run.'} />
        )}
        {data.slow.length > 0 && <SlowFacts rows={data.slow} />}
      </Section>

      <Section
        id="ops"
        title="Operations"
        note="Time to a correct answer, split into thinking and typing."
        info="Thinking: from the problem appearing to your first key. Typing: from the first key to the correct answer. Long thinking means slow recall or computation; long typing means slow keys, or working the answer out digit by digit. Errors count any keystroke that broke the answer."
      >
        {data.ops.all.n ? <OpsTable ops={data.ops} /> : <Locked text="Unlocks after your first run." />}
      </Section>

      <HeatSection id="mul" title="Multiplication" note="Rows are the 2–12 factor." bucket={data.mulB} full={data.mulF} centre={centre} sym="×" colTitle="other factor" />
      <HeatSection id="div" title="Division" note="Rows are the divisor; columns are the answer." bucket={data.divB} full={data.divF} centre={centre} sym="÷" colTitle="answer" />

      <Section id="addsub" title="Addition and subtraction" note="Compared with your median across every operation.">
        {data.addsub.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>Category</th>
                <th className="r hide-s">Problems</th>
                <th className="r">Median</th>
                <th className="r hide-s">90th pct</th>
                <th className="r hide-s">Errors</th>
                <th className="r">vs median</th>
              </tr>
            </thead>
            <tbody>
              {data.addsub.map((r) => {
                const rel = r.median / centre - 1;
                return (
                  <tr key={r.key}>
                    <td>{ADDSUB_NAMES[r.key]}</td>
                    <td className="r t2 hide-s">{r.n}</td>
                    <td className="r">{secs(r.median)}</td>
                    <td className="r t2 hide-s">{secs(r.p90)}</td>
                    <td className="r t2 hide-s">{pct(r.errorRate)}</td>
                    <td className={`r num ${rel > 0.1 ? 'down' : rel < -0.1 ? 'up' : 't2'}`}>{`${rel > 0 ? '+' : '−'}${Math.abs(rel * 100).toFixed(0)}%`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <Locked text="Unlocks once each category has five timed problems." />
        )}
      </Section>
        </>
      )}
    </Page>
  );
}

function Locked({ text }: { text: string }) {
  return <p className="locked t2">{text}</p>;
}

function OpsTable({ ops }: { ops: ReturnType<typeof opBreakdown> }) {
  const max = Math.max(...OPS.map((op) => ops[op].hesitationMedian + ops[op].executionMedian).filter(Number.isFinite), 1);
  const row = (key: string, sym: string, name: string, s: (typeof ops)['all'], total?: boolean) => (
    <tr key={key} className={total ? 'is-total' : ''}>
      <td className="op">{sym}</td>
      <td>{name}</td>
      <td className="r t2 hide-s">{s.n.toLocaleString()}</td>
      <td className="r">{secs(s.median)}</td>
      <td className="r t2 hide-s">{secs(s.p90)}</td>
      <td className="r t2">{pct(s.errorRate, 1)}</td>
      <td className="split-cell hide-s">
        <span className="split" aria-label={`thinking ${secs(s.hesitationMedian)}, typing ${secs(s.executionMedian)}`}>
          <i className="split-think" style={{ width: `${(s.hesitationMedian / max) * 100}%` }} />
          <i className="split-type" style={{ width: `${(s.executionMedian / max) * 100}%` }} />
        </span>
        <span className="split-num tnum">
          {secs(s.hesitationMedian)} + {secs(s.executionMedian)}
        </span>
      </td>
    </tr>
  );
  return (
    <table className="tbl tbl-ops">
      <thead>
        <tr>
          <th colSpan={2}>Operation</th>
          <th className="r hide-s">Problems</th>
          <th className="r">Median</th>
          <th className="r hide-s">90th pct</th>
          <th className="r">Errors</th>
          <th className="hide-s">
            <span className="key-think" /> Thinking <span className="key-type" /> Typing
          </th>
        </tr>
      </thead>
      <tbody>
        {OPS.map((op) => row(op, OP_SYMBOL[op], OP_NAME[op], ops[op]))}
        {row('all', '', 'All', ops.all, true)}
      </tbody>
    </table>
  );
}

function SlowFacts({ rows }: { rows: ReturnType<typeof slowestFacts> }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 8);
  return (
    <div className="sub-block">
      <table className="tbl">
        <thead>
          <tr>
            <th>Slowest facts, seen twice or more</th>
            <th className="r">Average</th>
            <th className="r">Seen</th>
            <th className="r hide-s">Errors</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((f) => (
            <tr key={f.key}>
              <td className="problem">{f.key.replace(/([+−×÷])/, ' $1 ')}</td>
              <td className="r num down">{secs(f.avgMs, 1)}</td>
              <td className="r t2">{f.seen}</td>
              <td className="r t2 hide-s">{f.errors}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 8 && (
        <button className="link sub-more" onClick={() => setAll((a) => !a)} aria-expanded={all}>
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  );
}

function HeatSection(props: { id: string; title: string; note: string; bucket: ReturnType<typeof bucketHeatmap>; full: ReturnType<typeof fullHeatmap>; centre: number; sym: '×' | '÷'; colTitle: string }) {
  const [view, setView] = useState<'bucket' | 'full'>('bucket');
  const { sym, centre } = props;
  const any = props.bucket.some((r) => r.some((c) => c.n));
  const rows = range(2, 12).map((n) => `${sym}${n}`);
  return (
    <Section id={props.id} title={props.title} note={props.note}>
      {any && Number.isFinite(centre) ? (
        <>
          <div className="hm-tools">
            <Seg label={`${props.title} view`} value={view} onChange={setView} options={[['bucket', 'By range'], ['full', 'Every fact to 20']]} />
          </div>
          <HeatLegend centreMs={centre} />
          {view === 'bucket' ? (
            <Heatmap
              rows={rows}
              cols={BUCKET_COLS}
              cells={props.bucket}
              centreMs={centre}
              showValues
              corner={props.colTitle}
              label={`${props.title} by range`}
              describe={(r, c) => (sym === '×' ? `${r + 2} × ${BUCKET_COLS[c]}` : `÷${r + 2} with answers ${BUCKET_COLS[c]}`)}
            />
          ) : (
            <Heatmap
              rows={rows}
              cols={range(2, 20).map(String)}
              cells={props.full}
              centreMs={centre}
              corner={props.colTitle}
              label={`${props.title}, every fact to 20`}
              describe={(r, c) => (sym === '×' ? `${r + 2} × ${c + 2}` : `${(r + 2) * (c + 2)} ÷ ${r + 2}`)}
            />
          )}
        </>
      ) : (
        <Locked text="Unlocks after your first run." />
      )}
    </Section>
  );
}

/** Deterministic sample used only for the dimmed empty-state preview. */
const SAMPLE_TREND: TrendPoint[] = (() => {
  const s = [52, 55, 54, 58, 57, 61, 60, 63, 62, 66, 64, 68, 67, 70, 69, 73, 71, 74, 76, 75];
  let best = 0;
  return s.map((score, i) => {
    best = Math.max(best, score);
    const w = s.slice(Math.max(0, i - 9), i + 1);
    return { i, t: Date.UTC(2026, 0, 1 + i), score, avg10: w.reduce((a, b) => a + b, 0) / w.length, best, device: 'desktop' as const };
  });
})();
