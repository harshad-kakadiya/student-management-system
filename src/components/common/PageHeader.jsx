export default function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl overflow-visible">
        <div className="mb-3 h-px w-12 bg-gradient-to-r from-gold to-gold/20" aria-hidden />
        {/* Extra top padding + line-height so Fraunces ascenders are not clipped by the scrollport */}
        <h1 className="pt-1 font-display text-3xl font-semibold leading-[1.2] tracking-tight text-ink sm:text-[2.15rem]">
          {title}
        </h1>
        {subtitle && <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Page({ children, className = '' }) {
  return <div className={`w-full px-4 py-7 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}
