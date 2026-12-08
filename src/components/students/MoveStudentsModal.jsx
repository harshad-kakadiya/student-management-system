import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, GraduationCap, Layers } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import feeService from '../../services/feeService.js';
import { useStandards } from '../../context/StandardsContext.jsx';
import { formatCurrency, formatStandard, getErrorMessage } from '../../utils/helpers.js';

const ACTIONS = [
  {
    id: 'sem',
    icon: Layers,
    title: 'Sem 1 → Sem 2',
    text: 'Moves Sem 1 students of the chosen standards to Sem 2 of the same standard.',
  },
  {
    id: 'promote',
    icon: GraduationCap,
    title: 'Next standard (year-end)',
    text: 'Moves Sem 2 students to Sem 1 of the next standard. Students in the last standard pass out. Start the new academic year in Fee Master first.',
  },
];

/**
 * Global "move students" wizard: choose action + standards -> dry-run preview -> (pending-fee question) -> result.
 * Fees stay exact: nothing is moved without the admin's explicit answer about pending fees.
 */
export default function MoveStudentsModal({ open, onClose, onDone }) {
  const { standards: STD_OPTIONS } = useStandards();
  const [step, setStep] = useState('choose'); // choose | preview | result
  const [type, setType] = useState('sem');
  const [standards, setStandards] = useState([]);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const [moved, setMoved] = useState(false);
  const [selected, setSelected] = useState(() => new Set()); // student ids ticked for the move

  useEffect(() => {
    if (!open) return;
    setSelected(new Set());
    setStep('choose');
    setType('sem');
    setStandards([]);
    setPreview(null);
    setResult(null);
    setBusy(false);
    setError('');
    setAsking(false);
    setMoved(false);
  }, [open]);

  const toggle = (std) => setStandards((cur) => (cur.includes(std) ? cur.filter((s) => s !== std) : [...cur, std]));
  const allSelected = standards.length === STD_OPTIONS.length;

  const loadPreview = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await feeService.previewMove(type, standards);
      setPreview(data);
      // Everyone who can move starts ticked; the admin unticks the ones who should stay.
      setSelected(
        new Set(data.standards.filter((r) => !r.missingFee).flatMap((r) => r.students.map((s) => s.id))),
      );
      setStep('preview');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not prepare the preview.'));
    } finally {
      setBusy(false);
    }
  };

  const rows = preview?.standards || [];
  const totals = useMemo(() => {
    const chosen = rows.flatMap((r) => r.students.filter((s) => selected.has(s.id)));
    const pending = chosen.filter((s) => s.pending > 0);
    return {
      eligible: rows.reduce((s, r) => s + r.eligible, 0),
      selected: chosen.length,
      withPending: pending.length,
      pendingTotal: Math.round(pending.reduce((s, p) => s + p.pending, 0) * 100) / 100,
      waiting: rows.reduce((s, r) => s + r.waiting, 0),
      missing: rows.filter((r) => r.missingFee),
    };
  }, [rows, selected]);

  const toggleStudent = (id) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const setGroup = (row, on) =>
    setSelected((cur) => {
      const next = new Set(cur);
      row.students.forEach((s) => (on ? next.add(s.id) : next.delete(s.id)));
      return next;
    });

  const run = async (carryPending) => {
    setAsking(false);
    setBusy(true);
    setError('');
    try {
      setResult(await feeService.executeMove(type, standards, carryPending, [...selected]));
      setMoved(true);
      setStep('result');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not move the students.'));
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    if (totals.withPending > 0) setAsking(true);
    else run(true);
  };

  const close = () => {
    if (busy) return;
    onClose();
    if (moved) onDone?.();
  };

  const label = type === 'sem' ? 'Sem 1 → Sem 2' : 'Next standard';
  const canMove = totals.selected > 0;

  let footer;
  if (step === 'choose') {
    footer = (
      <>
        <button type="button" className="btn-secondary" onClick={close}>Cancel</button>
        <button type="button" className="btn-primary" disabled={!standards.length || busy} onClick={loadPreview}>
          {busy && <Spinner className="h-4 w-4" />} Preview <ArrowRight className="h-4 w-4" />
        </button>
      </>
    );
  } else if (step === 'preview') {
    footer = (
      <>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => setStep('choose')}>Back</button>
        <button type="button" className="btn-primary" disabled={!canMove || busy} onClick={start}>
          {busy && <Spinner className="h-4 w-4" />} Move {totals.selected} student{totals.selected === 1 ? '' : 's'}
        </button>
      </>
    );
  } else {
    footer = (
      <button type="button" className="btn-primary" onClick={close}>Done</button>
    );
  }

  return (
    <>
      <Modal open={open} size="lg" title="Move students" onClose={asking ? undefined : close} footer={footer}>
        {error && (
          <p className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </p>
        )}

        {step === 'choose' && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {ACTIONS.map(({ id, icon: Icon, title, text }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setType(id)}
                  aria-pressed={type === id}
                  className={`rounded-xl border p-4 text-left transition ${
                    type === id ? 'border-gold bg-gold-soft ring-1 ring-gold-line' : 'border-line bg-white hover:border-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-ink">
                    <Icon className="h-4 w-4" /> {title}
                  </span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-ink-muted">{text}</span>
                </button>
              ))}
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="label !mb-0">Standards</span>
                <button type="button" className="text-xs font-semibold text-navy hover:underline" onClick={() => setStandards(allSelected ? [] : [...STD_OPTIONS])}>
                  {allSelected ? 'Clear all' : 'Select all'}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-10">
                {STD_OPTIONS.map((std) => {
                  const on = standards.includes(std);
                  return (
                    <button
                      key={std}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(std)}
                      className={`h-10 rounded-lg border text-sm font-semibold transition ${
                        on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-slate-300'
                      }`}
                    >
                      {formatStandard(std)}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-ink-muted">Nothing is changed yet. The next step shows exactly who will move.</p>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <p className="text-sm text-ink-muted">
              <span className="font-semibold text-ink">{label}</span> · academic year{' '}
              <span className="font-semibold text-ink">{preview.academicYear}</span>
            </p>

            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[520px] border-collapse">
                <thead className="border-b border-line bg-canvas">
                  <tr>
                    <th className="th">Std</th>
                    <th className="th text-right">Students</th>
                    <th className="th">Goes to</th>
                    <th className="th text-right">Pending fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.standard}>
                      <td className="td font-semibold">{formatStandard(r.standard)}</td>
                      <td className="td text-right tabular-nums">
                        {r.students.filter((s) => selected.has(s.id)).length}
                        <span className="text-ink-muted"> / {r.eligible}</span>
                      </td>
                      <td className="td text-sm">
                        {r.eligible === 0 ? (
                          <span className="text-ink-muted">
                            {r.waiting > 0 ? `${r.waiting} waiting for the new academic year` : 'No students'}
                          </span>
                        ) : r.missingFee ? (
                          <span className="font-semibold text-rose-700">{r.target} - fee not set</span>
                        ) : (
                          <>
                            {r.target}
                            {r.targetFee !== null && <span className="text-ink-muted"> · {formatCurrency(r.targetFee)}</span>}
                          </>
                        )}
                      </td>
                      <td className="td text-right tabular-nums">
                        {r.withPending > 0 ? (
                          <span className="font-semibold text-amber-700">
                            {r.withPending} · {formatCurrency(r.pendingTotal)}
                          </span>
                        ) : (
                          <span className="text-ink-muted">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totals.missing.length > 0 && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                The fee is not set for {[...new Set(totals.missing.map((r) => r.target))].join(', ')}. Those students will not move until it is added in Settings → Fee Master.
              </p>
            )}
            {type === 'promote' && rows.some((r) => r.standard === '8' && r.eligible > 0) && (
              <p className="rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink-muted">
                Std 8 students are archived as passed out and stay in Former Students with their full fee history.
              </p>
            )}
            {totals.eligible === 0 && rows.some((r) => r.otherSemCount > 0) && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {type === 'promote'
                  ? 'These standards have Sem 1 students only. Use "Sem 1 -> Sem 2" first, then come back for Next standard.'
                  : 'These standards have Sem 2 students only. Use "Next standard (year-end)" to promote them.'}
              </p>
            )}
            {totals.eligible > 0 && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="label !mb-0">Choose students to move</span>
                  <span className="text-xs text-ink-muted">
                    <span className="font-semibold text-ink">{totals.selected}</span> of {totals.eligible} selected
                  </span>
                </div>
                <div className="max-h-72 space-y-3 overflow-y-auto rounded-xl border border-line p-3">
                  {rows
                    .filter((r) => r.students.length > 0)
                    .map((r) => {
                      const ticked = r.students.filter((s) => selected.has(s.id)).length;
                      const all = ticked === r.students.length;
                      return (
                        <div key={r.standard}>
                          <div className="mb-1 flex items-center justify-between border-b border-line pb-1">
                            <span className="text-xs font-bold text-ink">
                              {formatStandard(r.standard)}
                              <span className="ml-2 font-normal text-ink-muted">
                                {r.passedOut ? 'passes out' : r.missingFee ? 'fee not set' : `→ ${r.target}`}
                              </span>
                            </span>
                            {!r.missingFee && (
                              <button type="button" className="text-xs font-semibold text-navy hover:underline" onClick={() => setGroup(r, !all)}>
                                {all ? 'Clear' : 'Select all'}
                              </button>
                            )}
                          </div>
                          <ul>
                            {r.students.map((s) => (
                              <li key={s.id}>
                                <label
                                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-canvas ${
                                    r.missingFee ? 'cursor-not-allowed opacity-50' : ''
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 accent-navy"
                                    checked={selected.has(s.id)}
                                    disabled={r.missingFee}
                                    onChange={() => toggleStudent(s.id)}
                                  />
                                  <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.name}</span>
                                  {s.pending > 0 ? (
                                    <span className="shrink-0 text-xs font-semibold tabular-nums text-amber-700">
                                      {formatCurrency(s.pending)} pending
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-xs font-semibold text-emerald-700">Paid</span>
                                  )}
                                </label>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                </div>
                <p className="mt-2 text-xs text-ink-muted">Untick a student to keep them where they are. Nothing happens to unticked students.</p>
              </div>
            )}
            {!canMove && totals.eligible === 0 && !rows.some((r) => r.otherSemCount > 0) && (
              <p className="text-sm text-ink-muted">No student is ready to move for this selection.</p>
            )}
            {!canMove && totals.eligible > 0 && <p className="text-sm text-amber-700">Tick at least one student to move.</p>}
          </div>
        )}

        {step === 'result' && result && (
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Done.
            </p>
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ['Moved', result.moved],
                ['Passed out', result.passedOut],
                ['Stayed (pending fee)', result.skippedPending],
                ['Old pending fee added', formatCurrency(result.carriedTotal)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-canvas p-3">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{k}</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {result.skippedOther > 0 && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                {result.skippedOther} student(s) did not move
                {result.missingFee?.length ? ` because the fee is not set for ${result.missingFee.join(', ')}` : ' because their record changed meanwhile'}.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Pending-fee question (Yes -> carry forward and move, No -> they stay) */}
      <Modal
        open={open && asking}
        size="sm"
        title="Pending fees"
        onClose={() => setAsking(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => run(false)}>No, keep them</button>
            <button type="button" className="btn-primary" onClick={() => run(true)}>Yes, move them</button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-muted">
          <span className="font-bold text-ink">{totals.withPending} student{totals.withPending === 1 ? '' : 's'}</span> still{' '}
          {totals.withPending === 1 ? 'has' : 'have'} a pending fee of{' '}
          <span className="font-bold text-amber-700">{formatCurrency(totals.pendingTotal)}</span>. Move them too?
        </p>
        <ul className="mt-3 space-y-1.5 text-xs text-ink-muted">
          <li>
            <span className="font-semibold text-ink">Yes</span>
            {' - '}they move, and their unpaid fee is added to the new semester as old pending fee. Their earlier fee history stays saved.
          </li>
          <li>
            <span className="font-semibold text-ink">No</span>
            {' - '}they stay where they are. Only students with no pending fee move.
          </li>
        </ul>
      </Modal>
    </>
  );
}
