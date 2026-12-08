import { useStandards } from '../../context/StandardsContext.jsx';
import { formatStandard } from '../../utils/helpers.js';

const PALETTE = ['#0B1F3A', '#C4A35A', '#1B3A66', '#9A7B3A', '#334155', '#D4B56E', '#12294A', '#B8954A', '#5B4B2A', '#8A7350'];

function polar(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
  const large = endAngle - startAngle > 180 ? 1 : 0;
  const o1 = polar(cx, cy, rOuter, startAngle);
  const o2 = polar(cx, cy, rOuter, endAngle);
  const i1 = polar(cx, cy, rInner, endAngle);
  const i2 = polar(cx, cy, rInner, startAngle);
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${i2.x} ${i2.y}`,
    'Z',
  ].join(' ');
}

/** Donut chart: active students per standard. */
export default function StdCountChart({ standards = [] }) {
  const { compareStandards } = useStandards();
  const rows = [...standards]
    .map((s) => ({
      standard: String(s.standard ?? ''),
      count: Number(s.studentCount ?? s.count ?? 0) || 0,
    }))
    .filter((s) => s.standard && s.count > 0)
    .sort((a, b) => compareStandards(a.standard, b.standard));

  const total = rows.reduce((sum, r) => sum + r.count, 0);

  if (!rows.length) {
    return <p className="text-sm text-ink-muted">No active students yet.</p>;
  }

  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 88;
  const rInner = 56;
  const gap = rows.length > 1 ? 2.5 : 0;

  let angle = 0;
  const slices = rows.map((r, i) => {
    const span = (r.count / total) * 360;
    const start = angle + gap / 2;
    const end = angle + span - gap / 2;
    angle += span;
    // Tiny slices still need a visible arc
    const safeEnd = end <= start ? start + 0.8 : end;
    return {
      ...r,
      color: PALETTE[i % PALETTE.length],
      start,
      end: safeEnd,
      pct: Math.round((r.count / total) * 100),
    };
  });

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-center sm:gap-8">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Students by standard">
          <circle cx={cx} cy={cy} r={(rOuter + rInner) / 2} fill="none" stroke="#EBEEF3" strokeWidth={rOuter - rInner} />
          {slices.map((s) => (
            <path
              key={s.standard}
              d={arcPath(cx, cy, rOuter, rInner, s.start, s.end)}
              fill={s.color}
            >
              <title>{`${formatStandard(s.standard)}: ${s.count} (${s.pct}%)`}</title>
            </path>
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-display text-3xl font-semibold tabular-nums leading-none text-ink">{total}</p>
          <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Students</p>
        </div>
      </div>

      <ul className="w-full max-w-[200px] space-y-2.5">
        {slices.map((s) => (
          <li key={s.standard} className="flex items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 font-semibold text-ink">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: s.color }} aria-hidden />
              {formatStandard(s.standard)}
            </span>
            <span className="tabular-nums text-ink-muted">
              <span className="font-semibold text-ink">{s.count}</span>
              <span className="ml-1.5 text-xs">· {s.pct}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
