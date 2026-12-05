import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Modal from '../common/Modal.jsx';
import { TextField } from '../common/FormField.jsx';
import { Spinner } from '../common/States.jsx';
import paymentService from '../../services/paymentService.js';
import { formatCurrency, getErrorMessage, todayInput } from '../../utils/helpers.js';

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer'];

const schema = z.object({
  amount: z
    .string()
    .min(1, 'Amount is required')
    .refine((v) => Number(v) > 0, 'Enter an amount greater than 0'),
  date: z.string().min(1, 'Date is required'),
  mode: z.enum(PAYMENT_MODES, { message: 'Select a payment mode' }),
  remarks: z.string().max(300, 'Keep remarks under 300 characters').optional(),
});

export default function PaymentModal({ open, studentId, remaining, onClose, onSaved }) {
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', date: todayInput(), mode: 'Cash', remarks: '' },
  });

  useEffect(() => {
    if (open) {
      reset({ amount: '', date: todayInput(), mode: 'Cash', remarks: '' });
      setServerError('');
    }
  }, [open, reset]);

  const submit = async (values) => {
    setServerError('');
    try {
      await paymentService.add(studentId, values);
      await onSaved?.();
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not record the payment.'));
    }
  };

  const runSave = (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    handleSubmit(submit)(e);
  };

  return (
    <Modal
      open={open}
      title="Add payment"
      onClose={isSubmitting ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="button" className="btn-primary" disabled={isSubmitting} onClick={runSave}>
            {isSubmitting && <Spinner className="h-4 w-4" />} Save payment
          </button>
        </>
      }
    >
      <div className="space-y-4">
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
            label="Amount (₹)"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="5000"
            error={errors.amount?.message}
            {...register('amount')}
          />
          <TextField label="Payment date" type="date" error={errors.date?.message} {...register('date')} />
        </div>
        <TextField as="select" label="Payment mode" error={errors.mode?.message} {...register('mode')}>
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
