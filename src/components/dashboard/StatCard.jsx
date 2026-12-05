const TONES = {
  navy: {
    icon: 'bg-navy/95 text-gold',
    wash: 'from-navy/[0.04] to-transparent',
    ring: 'ring-navy/10',
  },
  gold: {
    icon: 'bg-gold-soft text-gold-dark ring-1 ring-gold-line/70',
    wash: 'from-gold/[0.08] to-transparent',
    ring: 'ring-gold/15',
  },
  green: {
    icon: 'bg-success-soft text-success',
    wash: 'from-success/[0.06] to-transparent',
    ring: 'ring-success/15',
  },
  rose: {
    icon: 'bg-danger-soft text-danger',
    wash: 'from-danger/[0.06] to-transparent',
    ring: 'ring-danger/15',
  },
};

export default function StatCard({ label, value, icon: Icon, hint, tone = 'navy', delay = 0 }) {
  const t = TONES[tone] || TONES.navy;
  return (
    <div
      className={`card-lux group p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-pop animate-rise-in bg-gradient-to-br ${t.wash}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="section-label">{label}</p>
          <p className="mt-3 truncate font-display text-[1.65rem] font-semibold leading-none tracking-tight text-ink sm:text-[1.85rem]">
            {value}
          </p>
          {hint && <p className="mt-2 text-xs text-ink-muted">{hint}</p>}
        </div>
        {Icon && (
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-soft transition duration-300 group-hover:scale-[1.04] ${t.icon}`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <div className="mt-5 h-px w-full bg-gradient-to-r from-gold-line/80 via-line to-transparent" />
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <div className="card animate-pulse p-5">
      <div className="h-3 w-24 rounded bg-canvas-soft" />
      <div className="mt-4 h-8 w-32 rounded bg-canvas-soft" />
      <div className="mt-5 h-px w-full bg-line" />
    </div>
  );
}
