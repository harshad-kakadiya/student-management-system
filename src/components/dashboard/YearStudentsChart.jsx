/**
 * Full-width bar chart: students enrolled per academic year.
 */
export default function YearStudentsChart({ years = [] }) {
  const max = Math.max(...years.map((y) => y.count), 1);
  const n = Math.max(years.length, 1);
  const W = 720;
  const H = 248;
  const pad = { top: 32, right: 16, bottom: 46, left: 40 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;
  const slotW = plotW / n;
  const barW = Math.min(88, Math.max(44, slotW * 0.55));
  const ticks = [...new Set([0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t)))];

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Students per academic year">
        <defs>
          <linearGradient id="barGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D4B56E" />
            <stop offset="100%" stopColor="#C4A35A" />
          </linearGradient>
          <linearGradient id="barNavy" x1="0" y1="0" x2="0" y2="1">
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

        {years.map((item, i) => {
          const h = (item.count / max) * plotH;
          const x = pad.left + i * slotW + (slotW - barW) / 2;
          const y = pad.top + plotH - h;
          const isLatest = i === n - 1;
          return (
            <g key={item.academicYear}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(h, 3)}
                rx="10"
                fill={isLatest ? 'url(#barNavy)' : 'url(#barGold)'}
              >
                <title>
                  {item.academicYear}: {item.count} student{item.count === 1 ? '' : 's'}
                </title>
              </rect>
              <text
                x={x + barW / 2}
                y={y - 8}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="11"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {item.count}
              </text>
              <text
                x={x + barW / 2}
                y={pad.top + plotH + 18}
                textAnchor="middle"
                fill="#334155"
                fontSize="12"
                fontWeight="600"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {item.academicYear}
              </text>
              <text
                x={x + barW / 2}
                y={pad.top + plotH + 34}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {isLatest ? 'This year' : i === n - 2 ? 'Last year' : 'Earlier'}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
