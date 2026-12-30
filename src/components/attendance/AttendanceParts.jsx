import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isDate, isMonth, shiftDay, shiftMonth } from '../../utils/attendance.js';

export function StatusBadge({ status }) {
  const style =
    status === 'Present'
      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
      : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200';
  return <span className={`badge ${style}`}>{status}</span>;
}

export function TakenBadge({ taken }) {
  return taken ? (
    <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Taken</span>
  ) : (
    <span className="badge bg-gold-soft text-gold-dark ring-1 ring-gold-line">Pending</span>
  );
}

const TONES = {
  ink: 'text-ink',
  green: 'text-emerald-700',
  rose: 'text-rose-600',
};

export function StatStrip({ items }) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(({ label, value, tone = 'ink', hint }) => (
        <div key={label} className="card px-4 py-3.5">
          <p className="section-label">{label}</p>
          <p className={`mt-1.5 font-display text-2xl font-semibold tabular-nums ${TONES[tone]}`}>{value}</p>
          {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
        </div>
      ))}
    </div>
  );
}

export function PercentBar({ value }) {
  const color = value >= 85 ? 'bg-emerald-500' : value >= 65 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-12 text-sm font-semibold tabular-nums">{value}%</span>
    </div>
  );
}

/** Segmented filter tabs. `options` = [{ value, label, count }]. */
export function FilterTabs({ label, value, onChange, options, className = '' }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-lg border border-line bg-canvas p-0.5 ${className}`}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`inline-flex h-[34px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-sm sm:px-3 font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 ${
              on ? 'bg-navy text-white shadow-sm' : 'text-ink-muted hover:text-ink'
            }`}
          >
            {o.label}
            {o.count !== undefined && (
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${on ? 'bg-white/20' : 'bg-slate-200/70'}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Date or month input with previous / next buttons. Cannot go past `max`. */
export function PeriodPicker({ type = 'date', value, max, onChange, disabled = false }) {
  const month = type === 'month';
  const shift = month ? shiftMonth : shiftDay;
  const valid = month ? isMonth : isDate;
  const min = month ? '2000-01' : '2000-01-01';
  const ready = valid(value);
  const atMax = !ready || (max && value >= max);
  const atMin = !ready || value <= min;

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        className="btn-secondary w-10 px-0"
        aria-label={`Previous ${month ? 'month' : 'day'}`}
        disabled={disabled || atMin}
        onClick={() => onChange(shift(value, -1))}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <input
        type={type}
        className="input w-[10.5rem]"
        aria-label={month ? 'Month' : 'Date'}
        value={value || ''}
        min={min}
        max={max || undefined}
        disabled={disabled || !ready}
        onChange={(e) => {
          const next = e.target.value;
          if (valid(next) && next >= min && (!max || next <= max)) onChange(next);
        }}
      />
      <button
        type="button"
        className="btn-secondary w-10 px-0"
        aria-label={`Next ${month ? 'month' : 'day'}`}
        disabled={disabled || atMax}
        onClick={() => onChange(shift(value, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
