import { useEffect, useMemo, useState } from 'react';
import { B_BUCKETS, categoryLabel, isLeafCategory } from '../../core/categories';
import type { Attempt, DeviceType, Session } from '../../core/types';
import { OPS, OP_SYMBOL } from '../../core/types';
import {
  bucketHeatmap,
  categoryStats,
  fullHeatmap,
  opBreakdown,
  projectScore,
  scoreTrend,
  slowestFacts,
  timeStats,
} from '../../analytics/dashboard';
import { computeWeakness } from '../../analytics/weakness';
import { hintFor } from '../../analytics/hints';
import { buildReport } from '../../analytics/report';
import { allSessions, recentAttempts } from '../../logging/repo';
import { TrendChart } from '../charts/TrendChart';
import { Heatmap, HeatLegend } from '../charts/Heatmap';
import { SplitBars } from '../charts/SplitBars';
import { Gauge } from '../charts/Gauge';
import { fmtMs, fmtPct, fmtDate } from '../format';
import { navigate } from '../router';
import { Bar, Card, CountUp, Delta, Header, Kpi, Seg, Shell, vars } from '../console/kit';

type DeviceFilter = 'all' | DeviceType;
type ModeFilter = 'all' | 'classic';
const WINDOWS = [500, 2000, 10000, 0] as const;
const GOAL = 100;

export default function DashboardPage() {
  const [raw, setRaw] = useState<{ attempts: Attempt[]; sessions: Session[]; loadedAt: number } | null>(null);
  const [device, setDevice] = useState<DeviceFilter>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const [windowN, setWindowN] = useState<number>(2000);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([recentAttempts(), allSessions()]).then(([attempts, sessions]) => setRaw({ attempts, sessions, loadedAt: Date.now() }));
  }, []);

  const data = useMemo(() => {
    if (!raw) return null;
    const dev = device === 'all' ? undefined : device;
    const filtered = raw.attempts.filter((a) => (!dev || a.device === dev) && (mode === 'all' || a.mode === 'classic'));
    const attempts = windowN ? filtered.slice(-windowN) : filtered;
    // Speed delta: the latest 500 problems vs the 500 before them.
    const recent = timeStats(filtered.slice(-500));
    const prior = filtered.length >= 600 ? timeStats(filtered.slice(-1000, -500)) : null;
    return {
      attempts,
      trend: scoreTrend(raw.sessions, dev),
      ops: opBreakdown(attempts),
      proj: projectScore(attempts),
      mulB: bucketHeatmap(attempts, 'mul'),
      mulF: fullHeatmap(attempts, 'mul'),
      divB: bucketHeatmap(attempts, 'div'),
      divF: fullHeatmap(attempts, 'div'),
      addsub: categoryStats(attempts).filter((r) => /^(add|sub):/.test(r.key)).sort((a, b) => a.key.localeCompare(b.key)),
      slow: slowestFacts(attempts, 2, 25),
      weak: computeWeakness(attempts),
      speed: { now: recent.median, before: prior?.median ?? NaN },
      dev,
    };
  }, [raw, device, mode, windowN]);

  if (!raw || !data) {
    return (
      <Shell>
        <div className="eyebrow">Loading telemetry…</div>
      </Shell>
    );
  }

  if (raw.attempts.length === 0) {
    return (
      <Shell>
        <div className="empty-state">
          <Header dot="warn" eyebrow="Awaiting data" title="No runs recorded yet" sub="Play a few Classic runs — every problem you answer is logged and analysed here." />
          <p className="rise" style={vars({ '--d': '220ms' })}><button className="btn-glow" onClick={() => navigate('play')}>Start Classic →</button></p>
        </div>
      </Shell>
    );
  }

  const centre = data.ops.all.median;
  const trend = data.trend;
  const last = trend[trend.length - 1];
  const prev10 = trend.slice(-20, -10);
  const prevAvg = prev10.length ? prev10.reduce((t, p) => t + p.score, 0) / prev10.length : NaN;
  const pbPoint = last ? trend.find((p) => p.score === last.best) : undefined;
  const projected = data.proj?.projectedScore ?? NaN;

  const copyReport = async () => {
    const text = buildReport(raw.attempts.filter((a) => !data.dev || a.device === data.dev), raw.sessions, data.dev);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`✓ ${text.split('\n').length} lines copied`);
    } catch {
      const { download } = await import('../../io/exportImport');
      download('zetamac-report.txt', text, 'text/plain');
      setCopied('✓ report.txt downloaded');
    }
    setTimeout(() => setCopied(null), 4000);
  };

  const opps = data.proj ? data.proj.opportunities.filter((o) => isLeafCategory(o.key)).slice(0, 12) : [];
  const maxPts = Math.max(...opps.map((o) => o.points), 0.01);
  const weakest = data.weak.categories.filter((c) => isLeafCategory(c.key) && c.n >= 3 && c.weakness > 1.05).slice(0, 8);
  const maxOpMedian = Math.max(...OPS.map((op) => data.ops[op].median).filter(Number.isFinite), 1);
  const maxSlow = Math.max(...data.slow.map((f) => f.avgMs), 1);

  let idx = 0;
  const n = () => String(++idx).padStart(2, '0');

  return (
    <Shell>
        <Header
          eyebrow={<>Training telemetry · {device === 'all' ? 'all devices' : device}</>}
          title="Performance"
          sub={
            <>
              <CountUp className="b" value={data.attempts.length} format={(v) => Math.round(v).toLocaleString()} delay={150} /> problems analysed · <b>{trend.length}</b> Classic runs · updated{' '}
              {new Date(raw.loadedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </>
          }
          controls={
            <>
              <Seg<DeviceFilter> value={device} onChange={setDevice} options={[['all', 'All'], ['desktop', 'Desktop'], ['mobile', 'Mobile']]} label="Device" />
              <Seg<ModeFilter> value={mode} onChange={setMode} options={[['all', 'All modes'], ['classic', 'Classic']]} label="Problems from" />
              <select className="ctl" value={windowN} onChange={(e) => setWindowN(+e.target.value)} aria-label="Window">
                {WINDOWS.map((w) => (
                  <option key={w} value={w}>
                    {w ? `Last ${w.toLocaleString()}` : 'All time'}
                  </option>
                ))}
              </select>
              <button className="btn-glow" onClick={() => void copyReport()}>
                Export report
              </button>
              {copied && <span className="toast">{copied}</span>}
            </>
          }
        />

        <div className="grid grid-kpi">
          <div className="card kpi kpi-hero rise" style={vars({ '--d': '200ms' })}>
            <Gauge value={projected} caption="PROJECTED" />
            <div className="kpi-hero-text">
              <div className="kpi-label">Projected Classic score</div>
              <div className="big">
                {Number.isFinite(projected) ? (
                  projected >= GOAL ? (
                    <>Above the <b>{GOAL}</b> goal. Push the graduation target lower.</>
                  ) : (
                    <><b>{Math.ceil(GOAL - projected)}</b> points to the {GOAL} goal · <b>{fmtMs(data.proj!.meanMsPerProblem)}</b> mean per problem</>
                  )
                ) : (
                  'Needs finished problems from all four operations.'
                )}
              </div>
            </div>
          </div>
          <Kpi
            delay={260}
            label="Personal best"
            value={last ? last.best : NaN}
            format={(v) => (Number.isFinite(v) ? String(Math.round(v)) : '—')}
            foot={pbPoint ? `set ${fmtDate(pbPoint.t)}` : 'no Classic runs'}
            chip={last ? <span className="chip">{trend.length} runs</span> : null}
            spark={trend.map((p) => p.best).slice(-40)}
            sparkColor="#e76624"
          />
          <Kpi
            delay={320}
            label="10-run average"
            value={last ? last.avg10 : NaN}
            format={(v) => (Number.isFinite(v) ? v.toFixed(1) : '—')}
            foot={last ? `latest run ${last.score}` : ''}
            chip={Number.isFinite(prevAvg) && last ? <Delta value={last.avg10 - prevAvg} digits={1} goodWhenPositive /> : null}
            spark={trend.map((p) => p.score).slice(-30)}
          />
          <Kpi
            delay={380}
            label="Median solve"
            value={centre}
            format={(v) => (Number.isFinite(v) ? (v / 1000).toFixed(2) : '—')}
            unit="s"
            foot={`${fmtPct(data.ops.all.errorRate, 1)} error rate`}
            chip={Number.isFinite(data.speed.before) ? <Delta value={(data.speed.now - data.speed.before) / 1000} digits={2} suffix="s" goodWhenPositive={false} /> : null}
            spark={rollingMedians(data.attempts)}
            sparkColor="#3ccf55"
          />
        </div>

        <Card idx={n()} title="Score trajectory" note={device === 'all' ? 'Filter by device: phone and keyboard scores aren’t comparable.' : 'Every Classic run, the rolling 10-run average and your personal best.'} delay={440}>
          <TrendChart key={device} points={trend} />
        </Card>

        <div className="grid grid-2">
          <Card idx={n()} title="Operation breakdown" note="Median and p90 time to correct, error rate (any wrong-prefix keystroke)." delay={500}>
            <table className="dtable">
              <thead>
                <tr><th>Op</th><th className="num">n</th><th className="num">median</th><th className="num">p90</th><th className="num">errors</th></tr>
              </thead>
              <tbody>
                {OPS.map((op) => {
                  const s = data.ops[op];
                  return (
                    <tr key={op} style={vars({ '--i': OPS.indexOf(op) })}>
                      <td><span className="op-sym">{OP_SYMBOL[op]}</span></td>
                      <td className="num">{s.n.toLocaleString()}</td>
                      <td className="num">
                        <div className="bar-cell">
                          <Bar frac={s.median / maxOpMedian} i={OPS.indexOf(op)} />
                          {fmtMs(s.median)}
                        </div>
                      </td>
                      <td className="num">{fmtMs(s.p90)}</td>
                      <td className="num">{fmtPct(s.errorRate, 1)}</td>
                    </tr>
                  );
                })}
                <tr className="total" style={vars({ '--i': 4 })}>
                  <td>All</td>
                  <td className="num">{data.ops.all.n.toLocaleString()}</td>
                  <td className="num">{fmtMs(data.ops.all.median)}</td>
                  <td className="num">{fmtMs(data.ops.all.p90)}</td>
                  <td className="num">{fmtPct(data.ops.all.errorRate, 1)}</td>
                </tr>
              </tbody>
            </table>
          </Card>
          <Card idx={n()} title="Hesitation vs execution" note="Long hesitation: slow to recall or compute. Long execution: slow typing, or computing digit-by-digit while typing." delay={540}>
            <SplitBars
              rows={[
                ...OPS.map((op) => ({ label: OP_SYMBOL[op], hesitation: data.ops[op].hesitationMedian, execution: data.ops[op].executionMedian })),
                { label: 'Σ', hesitation: data.ops.all.hesitationMedian, execution: data.ops.all.executionMedian },
              ]}
            />
          </Card>
        </div>

        <Card
          idx={n()}
          title="Points left on the table"
          note="Extra Classic points if a category’s median dropped to your overall median, weighted by how often it appears in Classic. Projection = 120 s ÷ mean time per problem."
          delay={580}
        >
          {data.proj ? (
            <table className="dtable">
              <thead>
                <tr><th /><th>Category</th><th className="num">median</th><th className="num">n</th><th className="num">share</th><th className="num">points</th><th>Technique</th><th /></tr>
              </thead>
              <tbody>
                {opps.map((o, i) => (
                  <tr key={o.key} style={vars({ '--i': i })}>
                    <td className="rank">{String(i + 1).padStart(2, '0')}</td>
                    <td>{categoryLabel(o.key)}</td>
                    <td className="num">{fmtMs(o.medianMs)}</td>
                    <td className="num">{o.n}</td>
                    <td className="num">{fmtPct(o.share, 1)}</td>
                    <td className="num">
                      <div className="bar-cell">
                        <Bar warm frac={o.points / maxPts} i={i} />
                        <span className="pts">+{o.points.toFixed(2)}</span>
                      </div>
                    </td>
                    <td className="hint">{hintFor(o.key) ?? ''}</td>
                    <td><FocusLink k={o.key} /></td>
                  </tr>
                ))}
                {opps.length === 0 && (
                  <tr><td colSpan={8} className="hint">No category is slower than your median with ≥5 samples.</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <p className="card-note">Needs finished problems from all four operations.</p>
          )}
        </Card>

        <Card idx={n()} title="Multiplication map" note="Rows: the 2–12 factor. Left: bucketed by the other factor. Right: every fact up to 20 (7×8 and 8×7 combined). Hover a cell for details." delay={620}>
          <HeatLegend centreMs={centre} />
          <div className="heat-pair">
            <div>
              <div className="subhead">Bucketed</div>
              <Heatmap rows={rowLabels('×')} cols={B_BUCKETS.map((b) => b.key)} cells={data.mulB} centreMs={centre} showValues rowTitle="a" colTitle="b" describe={(r, c) => `${r + 2} × (${B_BUCKETS[c].key})`} />
            </div>
            <div>
              <div className="subhead">Fact grid 2–12 × 2–20</div>
              <Heatmap rows={rowLabels('')} cols={range(2, 20).map(String)} cells={data.mulF} centreMs={centre} rowTitle="a" colTitle="b" describe={(r, c) => `${r + 2} × ${c + 2}`} />
            </div>
          </div>
        </Card>

        <Card idx={n()} title="Division map" note="Rows: divisor 2–12. Columns: quotient (the answer)." delay={660}>
          <div className="heat-pair">
            <div>
              <div className="subhead">Bucketed</div>
              <Heatmap rows={rowLabels('÷')} cols={B_BUCKETS.map((b) => b.key)} cells={data.divB} centreMs={centre} showValues rowTitle="÷" colTitle="q" describe={(r, c) => `÷${r + 2}, quotient ${B_BUCKETS[c].key}`} />
            </div>
            <div>
              <div className="subhead">Fact grid 2–12 × 2–20</div>
              <Heatmap rows={rowLabels('')} cols={range(2, 20).map(String)} cells={data.divF} centreMs={centre} rowTitle="÷" colTitle="q" describe={(r, c) => `${(r + 2) * (c + 2)} ÷ ${r + 2}`} />
            </div>
          </div>
        </Card>

        <div className="grid grid-2-wide">
          <div className="stack">
            <Card idx={n()} title="Addition & subtraction" note="Relative speed vs your overall median: under 100% is faster." delay={700}>
              <table className="dtable">
                <thead>
                  <tr><th>Category</th><th className="num">n</th><th className="num">median</th><th className="num">p90</th><th className="num">errors</th><th className="num">vs median</th></tr>
                </thead>
                <tbody>
                  {data.addsub.map((r) => (
                    <tr key={r.key}>
                      <td>{categoryLabel(r.key)}</td>
                      <td className="num">{r.n}</td>
                      <td className="num">{fmtMs(r.median)}</td>
                      <td className="num">{fmtMs(r.p90)}</td>
                      <td className="num">{fmtPct(r.errorRate, 1)}</td>
                      <td className={`num ${r.median > centre * 1.1 ? 'bad' : r.median < centre * 0.9 ? 'good' : ''}`}>
                        {Number.isFinite(r.median) ? `${((r.median / centre) * 100).toFixed(0)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          <Card idx={n()} title="Weak spots & techniques" note="Weakness 1.00× = your average problem. Combines recent median time and error rate, with recent attempts weighted more." delay={740}>
            {weakest.length ? (
              <div className="hint-grid">
                {weakest.map((c) => (
                  <div className="hint-card" key={c.key}>
                    <div className="hint-top">
                      <span className="hint-name">{categoryLabel(c.key)}</span>
                      <span className="hint-score">{c.weakness.toFixed(2)}×</span>
                    </div>
                    <div className="hint-meta">MEDIAN {fmtMs(c.medianMs)} · N={c.n} · ERR {fmtPct(c.errorRate, 0)}</div>
                    {hintFor(c.key) && <div className="hint-body">{hintFor(c.key)}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="card-note">No clear weaknesses yet.</p>
            )}
          </Card>
          </div>
          <Card idx={n()} title="Slowest 25 facts" note="Seen at least twice, ranked by average time." delay={700}>
            {data.slow.length ? (
              <table className="dtable">
                <thead>
                  <tr><th /><th>Fact</th><th className="num">avg</th><th className="num">seen</th><th className="num">err</th></tr>
                </thead>
                <tbody>
                  {data.slow.map((f, i) => (
                    <tr key={f.key}>
                      <td className="rank">{String(i + 1).padStart(2, '0')}</td>
                      <td className="mono">{f.key}</td>
                      <td className="num">
                        <div className="bar-cell">
                          <Bar warm frac={f.avgMs / maxSlow} i={i} width={60} />
                          {fmtMs(f.avgMs)}
                        </div>
                      </td>
                      <td className="num">{f.seen}</td>
                      <td className="num">{f.errors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="card-note">No fact seen twice yet. Drills and more runs will fill this in.</p>
            )}
          </Card>
        </div>
    </Shell>
  );
}

/** Rolling median solve time over consecutive 100-problem blocks (for the KPI sparkline). */
function rollingMedians(attempts: Attempt[]): number[] {
  const out: number[] = [];
  const block = 100;
  for (let i = 0; i + block <= attempts.length; i += block) {
    const m = timeStats(attempts.slice(i, i + block)).median;
    if (Number.isFinite(m)) out.push(-m); // inverted so "up" = faster
  }
  return out.slice(-30);
}

const FEATURE_OF: Record<string, string> = {
  carry: 'carry', 'double-carry': 'doubleCarry', 'both>50': 'bothOver50', cross100: 'cross100',
  'ones-make-10': 'onesMake10', '1-digit': 'oneDigit', borrow: 'borrow', 'from-round': 'fromRound',
};

/** Jump to Focus mode preset to this category. */
function FocusLink({ k }: { k: string }) {
  let preset: unknown = null;
  const m = /^(mul|div):[×÷](\d+):[bq](\d+)-(\d+)$/.exec(k);
  if (m) preset = { kind: 'muldiv', op: m[1], factors: [+m[2]], bMin: +m[3], bMax: +m[4] };
  const t = /^(add|sub):(.+)$/.exec(k);
  if (t && FEATURE_OF[t[2]]) preset = { kind: 'addsub', op: t[1], features: [FEATURE_OF[t[2]]] };
  if (!preset) return null;
  return (
    <button
      className="focus-btn"
      onClick={() => {
        sessionStorage.setItem('zt.focusPreset', JSON.stringify(preset));
        navigate('play');
      }}
    >
      FOCUS →
    </button>
  );
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const rowLabels = (sym: string) => range(2, 12).map((n) => `${sym}${n}`);
