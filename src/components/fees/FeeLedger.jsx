import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Receipt } from 'lucide-react';
import { FeeStatusBadge } from '../common/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../common/States.jsx';
import { buildLedger, termTitle } from '../../utils/feeLedger.js';
import { formatCurrency, formatDate, formatStandard } from '../../utils/helpers.js';

function Stat({ label, value, cls = 'text-ink', note, hint }) {
  return (
    <div className="rounded-xl bg-canvas p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
      <p className={`mt-1.5 text-xl font-bold tabular-nums ${cls}`}>{value}</p>
      {note && <p className="mt-1 truncate text-xs text-ink-muted" title={note}>{note}</p>}
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

/**
 * Fees tab body: one tab per semester. Every semester shows its own breakdown and its own transactions.
 * A payment settles the oldest unpaid amount first (shown in the "Applied to" column).
 */
export default function FeeLedger({ student, payments, loading, error, onRetry }) {
  const ledger = useMemo(() => buildLedger(student, payments || []), [student, payments]);
  const terms = ledger.terms;
  const currentKey = terms.find((t) => t.current)?.key;
  const [activeKey, setActiveKey] = useState(currentKey);

  // Jump to the current semester whenever it changes (after a Move / Promote).
  useEffect(() => {
    setActiveKey(currentKey);
  }, [currentKey]);

  if (loading && !payments) return <div className="card"><LoadingState label="Loading fees…" /></div>;
  if (error) return <div className="card"><ErrorState message={error} onRetry={onRetry} /></div>;
  if (!terms.length) {
    return (
      <div className="card">
        <EmptyState icon={Receipt} title="No fee record" description="This student has no fee term yet." />
      </div>
    );
  }

  const t = terms.find((x) => x.key === activeKey) || terms[terms.length - 1];
  const title = termTitle(t);
  const settled = t.current ? t.pendingEnd === 0 : t.ownLeftNow === 0;
  const labelOf = (index) => termTitle(terms[index]);

  return (
    <div className="space-y-5">
      {/* All semesters at a glance */}
      <div className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-ink">Fee summary</h3>
            <p className="mt-0.5 text-xs text-ink-muted">
              All {terms.length} semester{terms.length === 1 ? '' : 's'} together · now in {termTitle(terms[terms.length - 1])} · {terms[terms.length - 1].year}
            </p>
          </div>
          <FeeStatusBadge status={student.feeStatus} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Total fee (all semesters)" value={formatCurrency(ledger.total.fee)} hint="After discount" />
          <Stat
            label="Total discount"
            value={formatCurrency(ledger.total.discount)}
            cls="text-amber-700"
            hint={
              ledger.total.discount > 0
                ? `Fee before discount ${formatCurrency(ledger.total.fee + ledger.total.discount)}`
                : 'No discount given'
            }
          />
          <Stat label="Total paid" value={formatCurrency(ledger.total.paid)} cls="text-emerald-700" />
          <Stat label="Remaining now" value={formatCurrency(ledger.total.remaining)} cls="text-rose-700" />
        </div>
      </div>

      {/* One tab per semester */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto overflow-y-hidden border-b border-line" role="tablist" aria-label="Semesters">
          <div className="flex min-w-max gap-1 px-3 pt-2">
            {terms.map((x) => {
              const active = x.key === t.key;
              const done = x.current ? x.pendingEnd === 0 : x.ownLeftNow === 0;
              return (
                <button
                  key={x.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveKey(x.key)}
                  className={`relative flex flex-col items-start rounded-t-lg px-4 py-2.5 text-left transition ${
                    active ? 'bg-canvas' : 'hover:bg-canvas/60'
                  }`}
                >
                  <span className={`flex items-center gap-2 text-sm font-bold ${active ? 'text-ink' : 'text-ink-muted'}`}>
                    <span className={`h-2 w-2 rounded-full ${done ? 'bg-emerald-500' : 'bg-amber-500'}`} aria-hidden />
                    Sem {x.sem}
                    {x.current && <span className="badge bg-gold-soft px-1.5 py-0 text-[10px] text-gold-dark ring-1 ring-gold-line">Current</span>}
                  </span>
                  <span className="mt-0.5 text-[11px] text-ink-muted">{formatStandard(x.std)} · {x.year}</span>
                  {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gold" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-ink">
              {title} <span className="font-normal text-ink-muted">· {t.year}</span>
            </h3>
            {settled ? (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> All paid
              </span>
            ) : (
              <span className="text-sm font-semibold text-amber-700">
                {formatCurrency(t.current ? t.pendingEnd : t.ownLeftNow)} {t.current ? 'still to pay' : 'of this semester is still unpaid'}
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label="Fee (Fee Master)" value={formatCurrency(t.base)} />
            <Stat
              label="Discount"
              value={t.discount > 0 ? `− ${formatCurrency(t.discount)}` : formatCurrency(0)}
              cls="text-amber-700"
              note={t.note}
            />
            <Stat
              label="Old pending fee"
              value={formatCurrency(t.carriedIn)}
              cls="text-rose-700"
              hint={
                t.carriedIn > 0
                  ? `Unpaid fee of ${t.index > 0 ? termTitle(terms[t.index - 1]) : 'the last semester'}, added to this semester. ${
                      t.olderLeftAtEnd === 0
                        ? 'All of it is paid now.'
                        : `${formatCurrency(t.clearedOlder)} paid, ${formatCurrency(t.olderLeftAtEnd)} still to pay.`
                    }`
                  : 'No unpaid fee from the last semester.'
              }
            />
            <Stat
              label="Total to pay"
              value={formatCurrency(t.payable)}
              hint={t.carriedIn > 0 ? 'This semester fee − discount + old pending fee' : 'This semester fee − discount'}
            />
            <Stat label="Paid" value={formatCurrency(t.paid)} cls="text-emerald-700" hint="Paid in this semester" />
            <Stat
              label={t.current ? 'Still to pay' : 'Left unpaid'}
              value={formatCurrency(t.pendingEnd)}
              cls={t.pendingEnd > 0 ? 'text-rose-700' : 'text-emerald-700'}
              hint={
                t.pendingEnd === 0
                  ? 'Nothing left'
                  : t.current
                    ? 'Balance to be collected'
                    : 'Added to the next semester as old pending fee'
              }
            />
          </div>

          {!t.current && t.clearedLater > 0 && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {formatCurrency(t.clearedLater)} of the fee left unpaid in this semester was paid later, in the next semester
              {t.ownLeftNow > 0 ? `. ${formatCurrency(t.ownLeftNow)} is still to pay.` : '. Nothing is left from this semester now.'}
            </p>
          )}
          {t.waived > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {formatCurrency(t.waived)} of this semester's fee was reduced by a discount given later.
            </p>
          )}

          {/* Transactions of this semester only */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-bold text-ink">Transactions · {title}</h4>
              <span className="text-xs text-ink-muted">
                {t.payments.length} payment{t.payments.length === 1 ? '' : 's'} · {formatCurrency(t.paid)}
              </span>
            </div>
            {t.payments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">
                No payment was made in this semester.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[600px] border-collapse">
                  <thead className="border-b border-line bg-canvas">
                    <tr>
                      <th className="th w-10">#</th>
                      <th className="th">Date</th>
                      <th className="th text-right">Amount</th>
                      <th className="th">Mode</th>
                      <th className="th">Used for</th>
                      <th className="th">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {t.payments.map((p, i) => (
                      <tr key={p.id ?? i}>
                        <td className="td text-xs font-bold text-slate-500">{i + 1}</td>
                        <td className="td whitespace-nowrap">{formatDate(p.date)}</td>
                        <td className="td text-right font-semibold tabular-nums text-emerald-700">{formatCurrency(p.amount)}</td>
                        <td className="td">
                          <span className="badge bg-canvas-soft text-slate-700">{p.mode || '—'}</span>
                        </td>
                        <td className="td text-xs">
                          {p.parts.length === 0 ? (
                            <span className="text-ink-muted">—</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {p.parts.map((part) => (
                                <li key={part.index} className="whitespace-nowrap">
                                  <span className="font-semibold tabular-nums text-ink">{formatCurrency(part.amount)}</span>
                                  <span className="text-ink-muted">
                                    {' '}
                                    → {part.index === t.index ? 'this semester fee' : `old pending fee of ${labelOf(part.index)}`}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                        <td className="td max-w-[200px] truncate text-ink-muted" title={p.remarks}>{p.remarks || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              Every payment first clears the oldest unpaid amount. So the old pending fee of an earlier semester is cleared first, then this semester's fee.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
