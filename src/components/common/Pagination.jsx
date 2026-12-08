import { ChevronLeft, ChevronRight } from 'lucide-react';

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function pageWindow(page, totalPages) {
  const pages = new Set([1, totalPages, page, page - 1, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap-' + p);
    out.push(p);
  });
  return out;
}

export default function Pagination({ page, totalPages, total, limit, onChange, pageSizeOptions = PAGE_SIZE_OPTIONS, onLimitChange }) {
  if (!totalPages || totalPages < 1) return null;
  const from = total ? (page - 1) * limit + 1 : 0;
  const to = Math.min(page * limit, total || 0);
  const showLimit = typeof onLimitChange === 'function';

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 sm:flex-row">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-ink-muted">
          {total ? (
            <>
              Showing <span className="font-semibold text-ink">{from}–{to}</span> of <span className="font-semibold text-ink">{total}</span>
            </>
          ) : (
            'No results'
          )}
        </p>
        {showLimit ? (
          <label className="inline-flex items-center gap-2 text-xs text-ink-muted">
            <span className="whitespace-nowrap">Rows per page</span>
            <select
              className="input h-8 w-[4.5rem] px-2 py-0 text-xs font-semibold text-ink"
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              aria-label="Rows per page"
            >
              {pageSizeOptions.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button type="button" className="icon-btn disabled:opacity-40" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pageWindow(page, totalPages).map((p) =>
          typeof p === 'string' ? (
            <span key={p} className="px-1 text-ink-muted">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              aria-current={p === page ? 'page' : undefined}
              className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition ${
                p === page ? 'bg-navy text-white' : 'text-ink-muted hover:bg-canvas-soft hover:text-ink'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className="icon-btn disabled:opacity-40" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}
