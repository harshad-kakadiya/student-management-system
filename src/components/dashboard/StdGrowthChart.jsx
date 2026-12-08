/**
 * Full-width grouped bars: each Standard, last year vs this year.
 */
import { compareStandards as compareStandardsDefault, formatStandard } from '../../utils/helpers.js';

export function buildStdGrowthRows(rows = [], compareStandards = compareStandardsDefault) {
  const years = [...new Set(rows.map((r) => r.academicYear).filter(Boolean))].sort();
  if (!years.length) return { lastYear: '', thisYear: '', rows: [] };

  const thisYear = years[years.length - 1];
  const lastYear = years.length > 1 ? years[years.length - 2] : '';

  const byStd = new Map();
  for (const r of rows) {
    if (r.academicYear !== thisYear && r.academicYear !== lastYear) continue;
    const key = String(r.standard);
    if (!byStd.has(key)) byStd.set(key, { standard: key, last: 0, current: 0 });
    const row = byStd.get(key);
    if (r.academicYear === thisYear) row.current += r.count;
    else row.last += r.count;
  }

  const list = [...byStd.values()]
    .map((r) => ({ ...r, delta: r.current - r.last }))
    .sort((a, b) => compareStandards(a.standard, b.standard));

  return { lastYear, thisYear, rows: list };
}

export default function StdGrowthChart({ rows = [], lastYear = '', thisYear = '' }) {
  const max = Math.max(...rows.flatMap((r) => [r.last, r.current]), 1);
  const n = Math.max(rows.length, 1);
  const H = 260;
  const pad = { top: 36, right: 14, bottom: 52, left: 40 };
  const hasLast = Boolean(lastYear);
  const groupW = 78;
  const gap = 18;
  const plotW = Math.max(640, n * groupW + Math.max(0, n - 1) * gap);
  const W = pad.left + plotW + pad.right;
  const plotH = H - pad.top - pad.bottom;
  const barW = hasLast ? 28 : 42;
  const ticks = [...new Set([0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t)))];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto"
        style={{ width: '100%', minWidth: n > 6 ? `${W}px` : undefined }}
        role="img"
        aria-label="Students per standard: last year vs this year"
      >
        <defs>
          <linearGradient id="growGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D4B56E" />
            <stop offset="100%" stopColor="#C4A35A" />
          </linearGradient>
          <linearGradient id="growNavy" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1B3A66" />
            <stop offset="100%" stopColor="#0B1F3A" />
          </linearGradient>
        </defs>

        {ticks.map((v) => {
          const y = pad.top + plotH - (v / max) * plotH;
          return (
            <g key={`t-${v}`}>
              <line
                x1={pad.left}
                x2={W - pad.right}
                y1={y}
                y2={y}
                stroke="#E2E6ED"
                strokeWidth="1"
                strokeDasharray={v === 0 ? undefined : '3 6'}
              />
              <text x={pad.left - 10} y={y + 3} textAnchor="end" fill="#94A3B8" fontSize="11" fontFamily="Plus Jakarta Sans, sans-serif">
                {v}
              </text>
            </g>
          );
        })}

        {rows.map((item, i) => {
          const gx = pad.left + i * (groupW + gap);
          const lastH = (item.last / max) * plotH;
          const curH = (item.current / max) * plotH;
          const lastX = gx;
          const curX = hasLast ? gx + barW + 8 : gx + (groupW - barW) / 2;
          const lastY = pad.top + plotH - lastH;
          const curY = pad.top + plotH - curH;
          const deltaLabel = item.delta > 0 ? `+${item.delta}` : item.delta < 0 ? String(item.delta) : '0';
          const deltaColor = item.delta > 0 ? '#1F6B4F' : item.delta < 0 ? '#9B3A45' : '#64748B';

          return (
            <g key={item.standard}>
              {hasLast && (
                <g>
                  <rect
                    x={lastX}
                    y={item.last > 0 ? lastY : pad.top + plotH - 6}
                    width={barW}
                    height={item.last > 0 ? Math.max(lastH, 3) : 6}
                    rx="8"
                    fill="url(#growGold)"
                  >
                    <title>{`${formatStandard(item.standard)} · ${lastYear}: ${item.last}`}</title>
                  </rect>
                  <text
                    x={lastX + barW / 2}
                    y={(item.last > 0 ? lastY : pad.top + plotH - 6) - 8}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill="#9A7B3A"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {item.last}
                  </text>
                </g>
              )}
              <g>
                <rect
                  x={curX}
                  y={item.current > 0 ? curY : pad.top + plotH - 6}
                  width={barW}
                  height={item.current > 0 ? Math.max(curH, 3) : 6}
                  rx="8"
                  fill="url(#growNavy)"
                >
                  <title>{`${formatStandard(item.standard)} · ${thisYear}: ${item.current}`}</title>
                </rect>
                <text
                  x={curX + barW / 2}
                  y={(item.current > 0 ? curY : pad.top + plotH - 6) - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0B1F3A"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {item.current}
                </text>
              </g>

              <text
                x={gx + groupW / 2}
                y={pad.top + plotH + 18}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill="#0F172A"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {formatStandard(item.standard)}
              </text>
              {hasLast && (
                <text
                  x={gx + groupW / 2}
                  y={pad.top + plotH + 36}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={deltaColor}
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {deltaLabel} vs last
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
