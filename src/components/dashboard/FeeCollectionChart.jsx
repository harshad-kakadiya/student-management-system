import { formatCurrency } from '../../utils/helpers.js';

/** Horizontal bars: Expected / Collected / Pending — fills the card width. */
export default function FeeCollectionChart({ expected = 0, collected = 0, pending = 0 }) {
  const max = Math.max(expected, collected, pending, 1);
  const rows = [
    { label: 'Expected', value: expected, color: '#C4A35A', track: 'bg-gold-soft' },
    { label: 'Collected', value: collected, color: '#1F6B4F', track: 'bg-success-soft' },
    { label: 'Pending', value: pending, color: '#9B3A45', track: 'bg-danger-soft' },
  ];

  return (
    <div className="space-y-5">
      {rows.map((r, i) => {
        const pct = Math.max(3, (r.value / max) * 100);
        return (
          <div key={r.label} style={{ animationDelay: `${i * 80}ms` }} className="animate-rise-in">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <span className="text-sm font-semibold text-ink">{r.label}</span>
              <span className="font-display text-base font-semibold tabular-nums text-ink">
                {formatCurrency(r.value)}
              </span>
            </div>
            <div className={`h-2.5 overflow-hidden rounded-md ${r.track}`}>
              <div
                className="h-full origin-left rounded-md transition-all duration-700 ease-out"
                style={{ width: `${pct}%`, backgroundColor: r.color }}
              />
            </div>
          </div>
        );
      })}
      {expected > 0 && (
        <p className="border-t border-line/80 pt-4 text-xs leading-relaxed text-ink-muted">
          Collected {Math.round((collected / expected) * 100)}% of expected · Pending{' '}
          {Math.round((pending / expected) * 100)}%
        </p>
      )}
    </div>
  );
}
