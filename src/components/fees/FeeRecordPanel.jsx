import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import Modal, { ConfirmDialog } from '../common/Modal.jsx';
import { TextField } from '../common/FormField.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import paymentService from '../../services/paymentService.js';
import { PAYMENT_MODES } from './PaymentModal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatAmount, toAmount } from '../../utils/studentForm.js';
import { formatCurrency, formatDate, getErrorMessage, todayInput, toDateInput } from '../../utils/helpers.js';

const emptyFee = () => ({ sem: '', fees: '', paid: '', pending: '', signDate: '' });

/** Oldest / first-added first (matches fee table Sem 1, 2, 3… sequence). */
function inAddOrder(payments) {
  return [...(payments || [])].sort((a, b) => {
    const ta = new Date(a.createdAt || a.date || 0).getTime();
    const tb = new Date(b.createdAt || b.date || 0).getTime();
    if (ta !== tb) return ta - tb;
    const ida = String(a.id || a._id || '');
    const idb = String(b.id || b._id || '');
    return ida.localeCompare(idb);
  });
}

/** Map payment list into the admission-form 4-row preview table (unchanged sheets). */
export function syncFeesPreview(payments, totalFeeValue, setValue, { dirty = true } = {}) {
  const total = toAmount(totalFeeValue) ?? 0;
  const rows = [emptyFee(), emptyFee(), emptyFee(), emptyFee()];
  const list = inAddOrder(payments)
    .map((p) => ({
      amount: Number(p.amount) || 0,
      date: toDateInput(p.date || p.paymentDate || ''),
    }))
    .filter((p) => p.amount > 0)
    .slice(0, 4);

  let paidSoFar = 0;
  list.forEach((p, i) => {
    paidSoFar += p.amount;
    rows[i] = {
      sem: String(i + 1),
      fees: i === 0 && total > 0 ? formatAmount(total) : '',
      paid: formatAmount(p.amount),
      pending: formatAmount(Math.max(0, total - paidSoFar)),
      signDate: p.date ? p.date.split('-').reverse().join('-') : '',
    };
  });
  if (list.length === 0 && total > 0) {
    rows[0] = { ...rows[0], fees: formatAmount(total), paid: '0', pending: formatAmount(total) };
  }
  setValue('fees', rows, { shouldDirty: dirty });
}

const dialogSchema = z.object({
  amount: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => Number(v) > 0, 'Enter an amount greater than 0'),
  date: z.string().min(1, 'Date is required'),
  mode: z.enum(PAYMENT_MODES, { message: 'Select a payment mode' }),
  remarks: z.string().max(500, 'Keep remarks under 500 characters').optional(),
});

function newLocalId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Dynamic fee payment records for the admission form.
 * Create: local drafts (saved with the student).
 * Edit/View: real Payment API (add / edit / delete).
 */
export default function FeeRecordPanel({
  mode,
  studentId,
  totalFee,
  setValue,
  draftPayments,
  onDraftChange,
}) {
  const toast = useToast();
  const readOnly = mode === 'view';
  const isCreate = mode === 'create';
  const total = toAmount(totalFee) ?? 0;

  const [remote, setRemote] = useState([]);
  const [loading, setLoading] = useState(!isCreate && Boolean(studentId));
  const [error, setError] = useState('');
  const [modal, setModal] = useState({ open: false, entry: null });
  const [toDelete, setToDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const payments = useMemo(
    () => inAddOrder(isCreate ? draftPayments || [] : remote),
    [isCreate, draftPayments, remote],
  );
  const paidSum = useMemo(() => payments.reduce((s, p) => s + (Number(p.amount) || 0), 0), [payments]);
  const remaining = Math.max(0, total - paidSum);

  const applyList = useCallback(
    (list, { dirty = false } = {}) => {
      const ordered = inAddOrder(list);
      setRemote(ordered);
      setError('');
      syncFeesPreview(ordered, totalFee, setValue, { dirty });
      setValue('initialPaid', String(ordered.reduce((s, p) => s + (Number(p.amount) || 0), 0)), { shouldDirty: false });
    },
    [totalFee, setValue],
  );

  const loadRemote = useCallback(
    async ({ silent = false } = {}) => {
      if (!studentId || isCreate) return;
      if (!silent) setLoading(true);
      try {
        const list = await paymentService.list(studentId);
        // Only this semester's payments belong here; earlier semesters are frozen history on the profile.
        applyList(list.filter((p) => p.current), { dirty: false });
      } catch (e) {
        setError(getErrorMessage(e, 'Could not load payments.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [studentId, isCreate, applyList],
  );

  useEffect(() => {
    loadRemote();
  }, [loadRemote]);

  // Keep preview + initialPaid in sync for create drafts / totalFee edits
  useEffect(() => {
    if (!isCreate) return;
    const list = draftPayments || [];
    const sum = list.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    setValue('initialPaid', sum ? String(sum) : '0');
    syncFeesPreview(list, totalFee, setValue);
  }, [isCreate, draftPayments, totalFee, setValue]);

  useEffect(() => {
    if (isCreate) return;
    if (!remote.length && !loading) syncFeesPreview(remote, totalFee, setValue);
    else if (remote.length) syncFeesPreview(remote, totalFee, setValue);
  }, [isCreate, totalFee]); // eslint-disable-line react-hooks/exhaustive-deps

  const openAdd = () => setModal({ open: true, entry: null });
  const openEdit = (entry) => setModal({ open: true, entry });
  const closeModal = () => setModal({ open: false, entry: null });

  const persistDraft = (next) => onDraftChange?.(next);

  const saveEntry = async (values) => {
    const amount = Number(values.amount);
    const editing = modal.entry;
    const othersPaid = payments
      .filter((p) => (editing ? String(p.id) !== String(editing.id) : true))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    if (total > 0 && othersPaid + amount > total + 0.001) {
      throw new Error(`Amount exceeds remaining fee (${formatCurrency(Math.max(0, total - othersPaid))}).`);
    }

    if (isCreate) {
      const row = {
        id: editing?.id || newLocalId(),
        amount,
        date: values.date,
        mode: values.mode,
        remarks: values.remarks || '',
      };
      const next = editing
        ? (draftPayments || []).map((p) => (p.id === editing.id ? row : p))
        : [...(draftPayments || []), row];
      persistDraft(next);
      closeModal();
      toast.success(editing ? 'Fee entry updated.' : 'Fee entry added.');
      return;
    }

    if (editing) {
      await paymentService.update(studentId, editing.id, values);
      toast.success('Fee entry updated.');
    } else {
      await paymentService.add(studentId, values);
      toast.success('Fee entry added.');
    }
    closeModal();
    await loadRemote({ silent: true });
  };

  const removeEntry = async () => {
    const entry = toDelete;
    if (!entry) return;
    setBusyId(entry.id);
    try {
      if (isCreate) {
        persistDraft((draftPayments || []).filter((p) => p.id !== entry.id));
        toast.success('Fee entry deleted.');
      } else {
        await paymentService.remove(studentId, entry.id);
        toast.success('Fee entry deleted.');
        await loadRemote({ silent: true });
      }
      setToDelete(null);
    } catch (e) {
      const msg = getErrorMessage(e, 'Could not delete payment.');
      setError(msg);
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          Paid <span className="font-semibold text-ink">{formatCurrency(paidSum)}</span>
          {total > 0 && (
            <>
              {' '}
              · Remaining <span className="font-semibold text-rose-700">{formatCurrency(remaining)}</span>
            </>
          )}
        </p>
        {!readOnly && (
          <button type="button" className="btn-primary btn-sm" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add fee
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading fee records…" className="py-8" />
      ) : error && !payments.length ? (
        <ErrorState message={error} onRetry={isCreate ? undefined : loadRemote} />
      ) : !payments.length ? (
        <EmptyState
          icon={Receipt}
          title="No fee entries yet"
          description="Add each installment as parents pay — for example 2500, then another 2500 later."
          action={
            !readOnly ? (
              <button type="button" className="btn-secondary btn-sm" onClick={openAdd}>
                <Plus className="h-4 w-4" /> Add fee
              </button>
            ) : null
          }
        />
      ) : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[480px] border-collapse">
            <thead>
              <tr>
                {['No.', 'Date', 'Amount', 'Mode', 'Remarks', !readOnly ? 'Actions' : null].filter(Boolean).map((h) => (
                  <th key={h} className="pb-1.5 pr-2 text-left text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr key={p.id} className="border-t border-line/70">
                  <td className="py-2.5 pr-2 text-xs font-bold text-slate-600">{i + 1}</td>
                  <td className="py-2.5 pr-2 text-sm whitespace-nowrap">{formatDate(p.date)}</td>
                  <td className="py-2.5 pr-2 text-sm font-semibold tabular-nums text-emerald-700">{formatCurrency(p.amount)}</td>
                  <td className="py-2.5 pr-2">
                    <span className="badge bg-canvas-soft text-slate-700">{p.mode || '—'}</span>
                  </td>
                  <td className="max-w-[180px] truncate py-2.5 pr-2 text-sm text-ink-muted" title={p.remarks}>
                    {p.remarks || '—'}
                  </td>
                  {!readOnly && (
                    <td className="py-2.5">
                      <div className="flex items-center gap-1">
                        <button type="button" className="icon-btn" aria-label="Edit" onClick={() => openEdit(p)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          className="icon-btn text-rose-600 hover:text-rose-700"
                          aria-label="Delete"
                          disabled={busyId === p.id}
                          onClick={() => setToDelete(p)}
                        >
                          {busyId === p.id ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && payments.length > 0 && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
      )}

      <FeeEntryModal
        open={modal.open}
        entry={modal.entry}
        remaining={editingRemaining(modal.entry, remaining)}
        onClose={closeModal}
        onSave={saveEntry}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        busy={Boolean(toDelete && busyId === toDelete.id)}
        title="Delete payment entry?"
        message={`This will remove the ${toDelete ? formatCurrency(toDelete.amount) : ''} payment${toDelete?.mode ? ` (${toDelete.mode})` : ''}. You can add it again later if needed.`}
        confirmLabel="Delete"
        onConfirm={removeEntry}
        onCancel={() => {
          if (!busyId) setToDelete(null);
        }}
      />
    </>
  );
}

function editingRemaining(entry, remaining) {
  if (!entry) return remaining;
  return remaining + (Number(entry.amount) || 0);
}

function FeeEntryModal({ open, entry, remaining, onClose, onSave }) {
  const editing = Boolean(entry);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(dialogSchema),
    defaultValues: { amount: '', date: todayInput(), mode: 'Cash', remarks: '' },
  });

  useEffect(() => {
    if (!open) return;
    setServerError('');
    reset({
      amount: entry ? String(entry.amount) : '',
      date: toDateInput(entry?.date) || todayInput(),
      mode: entry?.mode || 'Cash',
      remarks: entry?.remarks || '',
    });
  }, [open, entry, reset]);

  const submit = async (values) => {
    setServerError('');
    try {
      await onSave(values);
    } catch (e) {
      setServerError(getErrorMessage(e, e?.message || 'Could not save fee entry.'));
    }
  };

  const runSave = (event) => {
    event?.preventDefault?.();
    event?.stopPropagation?.();
    handleSubmit(submit)(event);
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Edit fee entry' : 'Add fee entry'}
      onClose={isSubmitting ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="button" className="btn-primary" disabled={isSubmitting} onClick={runSave}>
            {isSubmitting && <Spinner className="h-4 w-4" />} {editing ? 'Save changes' : 'Add entry'}
          </button>
        </>
      }
    >
      {/* No nested <form> — avoids submitting the parent admission form / page navigation. */}
      <div
        className="space-y-4"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
            e.preventDefault();
            e.stopPropagation();
            runSave(e);
          }
        }}
      >
        {typeof remaining === 'number' && (
          <p className="rounded-lg bg-gold-soft px-3 py-2 text-xs text-gold-dark">
            Remaining balance: <span className="font-bold">{formatCurrency(remaining)}</span>
          </p>
        )}
        {serverError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {serverError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Amount (₹) *"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="2500"
            error={errors.amount?.message}
            {...register('amount')}
          />
          <TextField label="Payment date *" type="date" error={errors.date?.message} {...register('date')} />
        </div>
        <TextField as="select" label="Payment mode *" error={errors.mode?.message} {...register('mode')}>
          {PAYMENT_MODES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </TextField>
        <TextField as="textarea" label="Remarks" rows={3} placeholder="Optional note" error={errors.remarks?.message} {...register('remarks')} />
      </div>
    </Modal>
  );
}
