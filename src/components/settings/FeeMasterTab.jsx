import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Save, ShieldCheck, TriangleAlert } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import settingsService from '../../services/settingsService.js';
import feeService from '../../services/feeService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { ConfirmDialog } from '../common/Modal.jsx';
import { ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import { formatCurrency, formatStandard, getErrorMessage } from '../../utils/helpers.js';

/** "2026-27" -> "2027-28" */
function nextYear(year) {
  const start = Number(String(year).slice(0, 4));
  if (!Number.isFinite(start)) return '';
  const next = start + 1;
  return `${next}-${String((next + 1) % 100).padStart(2, '0')}`;
}

const toInputs = (fees) =>
  Object.fromEntries(
    (fees || []).map((r) => [r.standard, { sem1: r.sem1 === null ? '' : String(r.sem1), sem2: r.sem2 === null ? '' : String(r.sem2) }]),
  );

export default function FeeMasterTab() {
  const toast = useToast();
  const { data: saved, setData: setSaved, loading, error, reload } = useFetch(() => settingsService.getFeeMaster(), []);

  const [inputs, setInputs] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [confirmYear, setConfirmYear] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [audit, setAudit] = useState(null);
  const [auditing, setAuditing] = useState(false);

  useEffect(() => {
    if (saved) setInputs(toInputs(saved.fees));
  }, [saved]);

  const dirty = useMemo(() => {
    if (!saved) return false;
    const base = toInputs(saved.fees);
    return Object.keys(base).some((std) => base[std].sem1 !== (inputs[std]?.sem1 ?? '') || base[std].sem2 !== (inputs[std]?.sem2 ?? ''));
  }, [saved, inputs]);

  const setCell = (std, key, value) => {
    setInputs((cur) => ({ ...cur, [std]: { ...cur[std], [key]: value } }));
    setErrors((cur) => ({ ...cur, [`${std}.${key}`]: undefined }));
  };

  const save = async (e) => {
    e.preventDefault();
    const next = {};
    for (const std of Object.keys(inputs)) {
      for (const key of ['sem1', 'sem2']) {
        const raw = String(inputs[std]?.[key] ?? '').trim();
        if (raw !== '' && !(Number.isFinite(Number(raw)) && Number(raw) >= 0)) next[`${std}.${key}`] = 'Enter a valid amount';
      }
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const fees = (saved.fees || []).map((r) => ({
        standard: r.standard,
        sem1: String(inputs[r.standard]?.sem1 ?? '').trim(),
        sem2: String(inputs[r.standard]?.sem2 ?? '').trim(),
      }));
      setSaved(await settingsService.updateFeeMaster({ fees }));
      toast.success('Fee Master saved. New admissions and future semesters will use these fees.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save Fee Master.'));
    } finally {
      setSaving(false);
    }
  };

  const rollYear = async () => {
    setRolling(true);
    try {
      setSaved(await settingsService.updateFeeMaster({ academicYear: nextYear(saved.academicYear) }));
      setConfirmYear(false);
      toast.success('New academic year started. You can now promote Sem 2 students.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not change the academic year.'));
    } finally {
      setRolling(false);
    }
  };

  const runAudit = async () => {
    setAuditing(true);
    try {
      setAudit(await feeService.audit());
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not run the fee audit.'));
    } finally {
      setAuditing(false);
    }
  };

  if (loading && !saved) return <div className="card"><LoadingState label="Loading Fee Master…" /></div>;
  if (error && !saved) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;

  const upcoming = nextYear(saved.academicYear);

  return (
    <div className="space-y-5">
      {/* Academic year */}
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-soft text-gold-dark">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">Academic year</h2>
              <p className="mt-0.5 text-sm text-ink-muted">
                Current year: <span className="font-bold text-ink">{saved.academicYear}</span>. New admissions are recorded in this year.
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                When the new session begins, start the next year here. Then Sem 2 students can be promoted to the next standard.
              </p>
            </div>
          </div>
          <button type="button" className="btn-secondary shrink-0" onClick={() => setConfirmYear(true)}>
            Start {upcoming}
          </button>
        </div>
      </div>

      {/* Fee table */}
      <form className="card overflow-hidden" onSubmit={save} noValidate>
        <div className="border-b border-line px-6 py-4">
          <h2 className="text-base font-bold text-ink">Fee Master</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            Set the fee for every standard and semester. A student's fee is taken from here and cannot be typed per student.
            Changing a fee affects only new admissions and future semesters, never fees already assigned.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse">
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th className="th w-32">Standard</th>
                <th className="th">Sem 1 fee (₹)</th>
                <th className="th">Sem 2 fee (₹)</th>
                <th className="th text-right">Year total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(saved.fees || []).map((row) => {
                const s1 = String(inputs[row.standard]?.sem1 ?? '').trim();
                const s2 = String(inputs[row.standard]?.sem2 ?? '').trim();
                const total = (s1 === '' ? 0 : Number(s1) || 0) + (s2 === '' ? 0 : Number(s2) || 0);
                return (
                  <tr key={row.standard}>
                    <td className="td font-semibold text-ink">{formatStandard(row.standard)}</td>
                    {['sem1', 'sem2'].map((key) => (
                      <td key={key} className="td">
                        <input
                          className={`input max-w-[160px] ${errors[`${row.standard}.${key}`] ? 'input-error' : ''}`}
                          inputMode="decimal"
                          placeholder="Not set"
                          value={inputs[row.standard]?.[key] ?? ''}
                          aria-label={`${formatStandard(row.standard)} ${key === 'sem1' ? 'Sem 1' : 'Sem 2'} fee`}
                          onChange={(e) => setCell(row.standard, key, e.target.value)}
                        />
                        {errors[`${row.standard}.${key}`] && <p className="field-error">{errors[`${row.standard}.${key}`]}</p>}
                      </td>
                    ))}
                    <td className="td text-right font-semibold tabular-nums text-ink-muted">{total > 0 ? formatCurrency(total) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-canvas px-6 py-4">
          <p className="text-xs text-ink-muted">Leave a cell empty if that semester is not offered yet. Students cannot be added until it is set.</p>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" disabled={!dirty || saving} onClick={() => setInputs(toInputs(saved.fees))}>
              Reset
            </button>
            <button type="submit" className="btn-primary" disabled={!dirty || saving}>
              {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Save fees
            </button>
          </div>
        </div>
      </form>

      {/* Audit */}
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-navy">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">Fee audit</h2>
              <p className="mt-0.5 text-sm text-ink-muted">
                Re-checks every student's fees, payments, carried-forward amounts and the dashboard totals. Nothing is changed.
              </p>
            </div>
          </div>
          <button type="button" className="btn-secondary shrink-0" onClick={runAudit} disabled={auditing}>
            {auditing ? <Spinner className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />} Run fee audit
          </button>
        </div>

        {audit && (
          <div className="border-t border-line px-6 py-4">
            {audit.ok ? (
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> All {audit.students} student(s) match. No mismatch found.
              </p>
            ) : (
              <p className="flex items-center gap-2 text-sm font-semibold text-rose-700">
                <TriangleAlert className="h-4 w-4" /> {audit.issues.length} mismatch(es) found.
              </p>
            )}
            <dl className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                ['Expected', audit.totals?.expected],
                ['Collected', audit.totals?.collected],
                ['Pending', audit.totals?.pending],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-canvas p-3">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-lg font-bold tabular-nums text-ink">{formatCurrency(value)}</dd>
                </div>
              ))}
            </dl>
            {!audit.ok && (
              <ul className="mt-3 max-h-56 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-rose-700">
                {audit.issues.map((issue, i) => (
                  <li key={i}>{typeof issue === 'string' ? issue : `${issue.name ? `${issue.name}: ` : ''}${issue.message}`}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmYear}
        title={`Start academic year ${upcoming}?`}
        message={`New admissions will be recorded in ${upcoming}, and Sem 2 students of ${saved.academicYear} become eligible for promotion. This cannot be undone.`}
        confirmLabel={`Start ${upcoming}`}
        busy={rolling}
        onConfirm={rollYear}
        onCancel={() => setConfirmYear(false)}
      />
    </div>
  );
}
