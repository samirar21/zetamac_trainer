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
} from '../../analytics/dashboard';
import { computeWeakness } from '../../analytics/weakness';
import { hintFor } from '../../analytics/hints';
import { buildReport } from '../../analytics/report';
import { allSessions, recentAttempts } from '../../logging/repo';
import { TrendChart } from '../charts/TrendChart';
import { Heatmap, HeatLegend } from '../charts/Heatmap';
import { SplitBars } from '../charts/SplitBars';
import { fmtMs, fmtPct } from '../format';
import { navigate } from '../router';

type DeviceFilter = 'all' | DeviceType;
type ModeFilter = 'all' | 'classic';
const WINDOWS = [500, 2000, 10000, 0] as const;

export default function DashboardPage() {
  const [raw, setRaw] = useState<{ attempts: Attempt[]; sessions: Session[] } | null>(null);
  const [device, setDevice] = useState<DeviceFilter>('all');
  const [mode, setMode] = useState<ModeFilter>('all');
  const [windowN, setWindowN] = useState<number>(2000);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([recentAttempts(), allSessions()]).then(([attempts, sessions]) => setRaw({ attempts, sessions }));
  }, []);

  const data = useMemo(() => {
    if (!raw) return null;
    const dev = device === 'all' ? undefined : device;
    let attempts = raw.attempts.filter((a) => (!dev || a.device === dev) && (mode === 'all' || a.mode === 'classic'));
    if (windowN) attempts = attempts.slice(-windowN);
    const ops = opBreakdown(attempts);
    return {
      attempts,
      trend: scoreTrend(raw.sessions, dev),
      ops,
      proj: projectScore(attempts),
      mulB: bucketHeatmap(attempts, 'mul'),
      mulF: fullHeatmap(attempts, 'mul'),
      divB: bucketHeatmap(attempts, 'div'),
      divF: fullHeatmap(attempts, 'div'),
      addsub: categoryStats(attempts).filter((r) => /^(add|sub):/.test(r.key)).sort((a, b) => a.key.localeCompare(b.key)),
      slow: slowestFacts(attempts, 2, 25),
      weak: computeWeakness(attempts),
      dev,
    };
  }, [raw, device, mode, windowN]);

  if (!raw || !data) return <div className="muted pad">Loading…</div>;
  if (raw.attempts.length === 0) {
    return (
      <div className="page">
        <h1>Dashboard</h1>
        <p className="muted">No data yet. Play a few Classic runs and come back.</p>
        <button className="primary" onClick={() => navigate('play')}>Play Classic</button>
      </div>
    );
  }

  const centre = data.ops.all.median;
  const last = data.trend[data.trend.length - 1];

  const copyReport = async () => {
    const text = buildReport(
      raw.attempts.filter((a) => !data.dev || a.device === data.dev),
      raw.sessions,
      data.dev,
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`Copied ${text.split('\n').length} lines to clipboard.`);
    } catch {
      // Clipboard can be blocked (e.g. insecure context) — fall back to a download.
      const { download } = await import('../../io/exportImport');
      download('zetamac-report.txt', text, 'text/plain');
      setCopied('Clipboard unavailable — downloaded report.txt instead.');
    }
    setTimeout(() => setCopied(null), 4000);
  };

  const opps = data.proj ? data.proj.opportunities.filter((o) => isLeafCategory(o.key)).slice(0, 12) : [];
  const weakest = data.weak.categories.filter((c) => isLeafCategory(c.key) && c.n >= 3 && c.weakness > 1.05).slice(0, 8);

  return (
    <div className="page dashboard">
      <div className="filters">
        <h1>Dashboard</h1>
        <label>
          Device{' '}
          <select value={device} onChange={(e) => setDevice(e.target.value as DeviceFilter)}>
            <option value="all">all</option>
            <option value="desktop">desktop</option>
            <option value="mobile">mobile</option>
          </select>
        </label>
        <label>
          Problems from{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value as ModeFilter)}>
            <option value="all">all modes</option>
            <option value="classic">Classic only</option>
          </select>
        </label>
        <label>
          Window{' '}
          <select value={windowN} onChange={(e) => setWindowN(+e.target.value)}>
            {WINDOWS.map((w) => (
              <option key={w} value={w}>
                {w ? `last ${w.toLocaleString()} problems` : 'all time'}
              </option>
            ))}
          </select>
        </label>
        <button className="primary" onClick={() => void copyReport()}>Export report</button>
        {copied && <span className="good small">{copied}</span>}
      </div>

      <div className="tiles">
        <Tile label="Projected Classic score" value={data.proj ? data.proj.projectedScore.toFixed(0) : '—'} sub={data.proj ? `${fmtMs(data.proj.meanMsPerProblem)} mean per problem` : 'needs data for all 4 ops'} />
        <Tile label="Personal best" value={last ? String(last.best) : '—'} sub={last ? `${data.trend.length} Classic runs` : 'no Classic runs'} />
        <Tile label="Last 10 average" value={last ? last.avg10.toFixed(1) : '—'} sub={last ? `latest ${last.score}` : ''} />
        <Tile label="Median solve" value={fmtMs(centre)} sub={`${data.attempts.length.toLocaleString()} problems · ${fmtPct(data.ops.all.errorRate)} errors`} />
      </div>

      <Section title="Score trend (Classic)" note={device === 'all' ? 'Tip: filter by device — phone and keyboard scores aren’t comparable.' : undefined}>
        <TrendChart points={data.trend} />
      </Section>

      <Section title="Operation breakdown">
        <table className="table">
          <thead>
            <tr>
              <th>Op</th><th className="num">n</th><th className="num">median</th><th className="num">p90</th>
              <th className="num">error rate</th><th className="num">hesitation</th><th className="num">execution</th>
            </tr>
          </thead>
          <tbody>
            {[...OPS, 'all' as const].map((op) => {
              const s = data.ops[op];
              return (
                <tr key={op} className={op === 'all' ? 'total' : ''}>
                  <td>{op === 'all' ? 'All' : OP_SYMBOL[op]}</td>
                  <td className="num">{s.n}</td>
                  <td className="num">{fmtMs(s.median)}</td>
                  <td className="num">{fmtMs(s.p90)}</td>
                  <td className="num">{fmtPct(s.errorRate, 1)}</td>
                  <td className="num">{fmtMs(s.hesitationMedian)}</td>
                  <td className="num">{fmtMs(s.executionMedian)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>

      <Section
        title="Projected score & points left on the table"
        note="Projection = 120 s ÷ mean time per problem (the four ops equally likely). Points = extra Classic score if that category’s median dropped to your overall median, weighted by how often it appears in Classic."
      >
        {data.proj ? (
          <table className="table">
            <thead>
              <tr><th>Category</th><th className="num">median</th><th className="num">n</th><th className="num">share of Classic</th><th className="num">points</th><th>Hint</th><th /></tr>
            </thead>
            <tbody>
              {opps.map((o) => (
                <tr key={o.key}>
                  <td>{categoryLabel(o.key)}</td>
                  <td className="num">{fmtMs(o.medianMs)}</td>
                  <td className="num">{o.n}</td>
                  <td className="num">{fmtPct(o.share, 1)}</td>
                  <td className="num"><b>+{o.points.toFixed(2)}</b></td>
                  <td className="hint">{hintFor(o.key) ?? ''}</td>
                  <td><FocusLink k={o.key} /></td>
                </tr>
              ))}
              {opps.length === 0 && <tr><td colSpan={7} className="muted">No category is slower than your median with ≥5 samples.</td></tr>}
            </tbody>
          </table>
        ) : (
          <p className="muted">Needs at least a few finished problems of each operation.</p>
        )}
      </Section>

      <Section title="Multiplication heatmap" note="Rows: the 2–12 factor. Bucketed by the other factor, then every fact up to 20 (7×8 and 8×7 are combined).">
        <HeatLegend centreMs={centre} />
        <div className="heat-pair">
          <Heatmap rows={rowLabels('×')} cols={B_BUCKETS.map((b) => b.key)} cells={data.mulB} centreMs={centre} showValues rowTitle="a" colTitle="b" describe={(r, c) => `${r + 2} × (${B_BUCKETS[c].key})`} />
          <Heatmap rows={rowLabels('')} cols={range(2, 20).map(String)} cells={data.mulF} centreMs={centre} rowTitle="a" colTitle="b" describe={(r, c) => `${r + 2} × ${c + 2}`} />
        </div>
      </Section>

      <Section title="Division heatmap" note="Rows: divisor 2–12. Columns: quotient (the answer).">
        <div className="heat-pair">
          <Heatmap rows={rowLabels('÷')} cols={B_BUCKETS.map((b) => b.key)} cells={data.divB} centreMs={centre} showValues rowTitle="÷" colTitle="q" describe={(r, c) => `÷${r + 2}, quotient ${B_BUCKETS[c].key}`} />
          <Heatmap rows={rowLabels('')} cols={range(2, 20).map(String)} cells={data.divF} centreMs={centre} rowTitle="÷" colTitle="q" describe={(r, c) => `${(r + 2) * (c + 2)} ÷ ${r + 2}`} />
        </div>
      </Section>

      <Section title="Addition & subtraction categories">
        <table className="table">
          <thead>
            <tr><th>Category</th><th className="num">n</th><th className="num">median</th><th className="num">p90</th><th className="num">error rate</th><th className="num">vs overall</th></tr>
          </thead>
          <tbody>
            {data.addsub.map((r) => (
              <tr key={r.key}>
                <td>{categoryLabel(r.key)}</td>
                <td className="num">{r.n}</td>
                <td className="num">{fmtMs(r.median)}</td>
                <td className="num">{fmtMs(r.p90)}</td>
                <td className="num">{fmtPct(r.errorRate, 1)}</td>
                <td className={`num ${r.median > centre * 1.1 ? 'bad' : r.median < centre * 0.9 ? 'good' : ''}`}>{Number.isFinite(r.median) ? `${((r.median / centre) * 100).toFixed(0)}%` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Hesitation vs execution" note="Long hesitation = slow to compute or recall before typing. Long execution = typing slowly or computing digit-by-digit while typing.">
        <SplitBars
          rows={[...OPS.map((op) => ({ label: OP_SYMBOL[op], hesitation: data.ops[op].hesitationMedian, execution: data.ops[op].executionMedian })), { label: 'all', hesitation: data.ops.all.hesitationMedian, execution: data.ops.all.executionMedian }]}
        />
      </Section>

      <Section title="Slowest 25 problems" note="Specific facts seen at least twice, ranked by average solve time.">
        {data.slow.length ? (
          <table className="table compact">
            <thead>
              <tr><th>Fact</th><th className="num">avg</th><th className="num">median</th><th className="num">seen</th><th className="num">errors</th></tr>
            </thead>
            <tbody>
              {data.slow.map((f) => (
                <tr key={f.key}>
                  <td className="mono">{f.key}</td>
                  <td className="num">{fmtMs(f.avgMs)}</td>
                  <td className="num">{fmtMs(f.medianMs)}</td>
                  <td className="num">{f.seen}</td>
                  <td className="num">{f.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">No fact seen twice yet. Drills and more runs will fill this in.</p>
        )}
      </Section>

      <Section title="Weakest categories & strategy hints" note="Weakness 1.00 = your average problem; combines recent median time and error rate (recent attempts weigh more).">
        {weakest.length ? (
          <ul className="hints">
            {weakest.map((c) => (
              <li key={c.key}>
                <b>{categoryLabel(c.key)}</b> <span className="muted">{c.weakness.toFixed(2)}× · {fmtMs(c.medianMs)} · n={c.n}</span>
                {hintFor(c.key) && <div className="hint">{hintFor(c.key)}</div>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No clear weaknesses yet.</p>
        )}
      </Section>
    </div>
  );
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
      className="link small"
      onClick={() => {
        sessionStorage.setItem('zt.focusPreset', JSON.stringify(preset));
        navigate('play');
      }}
    >
      focus →
    </button>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {sub && <div className="tile-sub muted">{sub}</div>}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {note && <p className="muted small">{note}</p>}
      {children}
    </section>
  );
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const rowLabels = (sym: string) => range(2, 12).map((n) => `${sym}${n}`);
