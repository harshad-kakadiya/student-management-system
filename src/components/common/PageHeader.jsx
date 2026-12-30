export default function PageHeader({ title, subtitle, actions, badge }) {
  // Extra top padding + line-height so Fraunces ascenders are not clipped by the scrollport
  const heading = (
    <h1 className="pt-1 font-display text-3xl font-semibold leading-[1.2] tracking-tight text-ink sm:text-[2.15rem]">
      {title}
    </h1>
  );
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl overflow-visible">
        <div className="mb-3 h-px w-12 bg-gradient-to-r from-gold to-gold/20" aria-hidden />
        {badge ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {heading}
            <div className="flex items-center gap-2 pt-1">{badge}</div>
          </div>
        ) : (
          heading
        )}
        {subtitle && <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Page({ children, className = '' }) {
  return <div className={`w-full px-4 py-7 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}
