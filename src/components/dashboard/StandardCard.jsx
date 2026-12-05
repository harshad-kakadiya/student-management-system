import { ArrowUpRight } from 'lucide-react';

export default function StandardCard({ item, onClick }) {
  const count = Number(item.studentCount ?? item.count ?? 0) || 0;
  const label = String(item.standard ?? '');
  const ordinal = (n) => {
    const v = Number(n) % 100;
    if (v >= 11 && v <= 13) return 'th';
    return ({ 1: 'st', 2: 'nd', 3: 'rd' })[v % 10] || 'th';
  };
  const display = /standard/i.test(label)
    ? label
    : /^\d+$/.test(label)
      ? `${label}${ordinal(label)} Standard`
      : `${label} Standard`;

  return (
    <button
      type="button"
      onClick={onClick}
      className="card-lux group w-full p-5 text-left transition duration-300 hover:-translate-y-1 hover:border-gold-line hover:shadow-pop focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">Standard</p>
          <p className="mt-2 font-display text-xl font-semibold tracking-tight text-ink">{display}</p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-canvas-soft text-ink-muted transition duration-300 group-hover:border-gold-line group-hover:bg-gold group-hover:text-navy">
          <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-6 flex items-end justify-between gap-2 border-t border-line/80 pt-4">
        <p className="text-sm text-ink-muted">
          <span className="font-display text-3xl font-semibold tabular-nums text-ink">{count}</span>
          <span className="ml-2">{count === 1 ? 'student' : 'students'}</span>
        </p>
        <span className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-dark opacity-0 transition group-hover:opacity-100">
          View
        </span>
      </div>
    </button>
  );
}
