import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, KeyRound, Save } from 'lucide-react';
import authService from '../../services/authService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Spinner } from '../common/States.jsx';
import { getErrorMessage } from '../../utils/helpers.js';

const schema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password must be at most 128 characters'),
    confirmPassword: z.string().min(1, 'Please confirm the new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: 'New password and confirmation do not match',
    path: ['confirmPassword'],
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

function PasswordField({ id, label, error, register, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete={autoComplete}
          className={`input pr-10 ${error ? 'input-error' : ''}`}
          {...register}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-muted hover:text-ink"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? 'Hide password' : 'Show password'}
          tabIndex={-1}
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

export default function PasswordTab() {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    reValidateMode: 'onChange',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const newPassword = watch('newPassword');
  const confirmPassword = watch('confirmPassword');
  const confirmMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword
      ? 'New password and confirmation do not match'
      : '';
  const confirmError = confirmMismatch || errors.confirmPassword?.message;

  const onSubmit = async (values) => {
    setSaving(true);
    try {
      await authService.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password updated successfully.');
      reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="card overflow-hidden" noValidate>
      <div className="flex items-start gap-4 border-b border-line bg-navy px-6 py-6 text-white">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold ring-1 ring-gold/40">
          <KeyRound className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Reset password</h2>
          <p className="mt-1 text-sm text-slate-300">
            Enter your current password, then choose a new one (at least 8 characters).
          </p>
        </div>
      </div>

      <div className="space-y-4 p-6">
        <PasswordField
          id="currentPassword"
          label="Current password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          register={register('currentPassword')}
        />
        <PasswordField
          id="newPassword"
          label="New password"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          register={register('newPassword')}
        />
        <PasswordField
          id="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          error={confirmError}
          register={register('confirmPassword')}
        />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-canvas px-6 py-4">
        <button type="button" className="btn-secondary" onClick={() => reset()} disabled={saving || !isDirty}>
          Clear
        </button>
        <button type="submit" className="btn-primary" disabled={saving || !isDirty || Boolean(confirmMismatch)}>
          {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Update password
        </button>
      </div>
    </form>
  );
}
