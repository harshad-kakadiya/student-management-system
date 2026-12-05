export default function DetailGrid({ title, items }) {
  return (
    <div className="card p-5">
      {title && <h3 className="mb-4 text-sm font-bold text-ink">{title}</h3>}
      <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium text-ink">{value || <span className="text-slate-400">—</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
