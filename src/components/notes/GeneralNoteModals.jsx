import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { TextField } from '../common/FormField.jsx';
import { Spinner } from '../common/States.jsx';
import { FilterTabs } from '../attendance/AttendanceParts.jsx';
import generalNoteService from '../../services/generalNoteService.js';
import { formatDate, getErrorMessage } from '../../utils/helpers.js';

const STATUS_OPTIONS = [
  { value: 'Pending', label: 'Pending' },
  { value: 'Completed', label: 'Completed' },
];

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Keep the title under 200 characters'),
  description: z.string().trim().max(5000, 'Keep the description under 5000 characters'),
  status: z.enum(['Pending', 'Completed']),
});

export function GeneralNoteBadge({ status }) {
  const style =
    status === 'Completed'
      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
      : 'bg-gold-soft text-gold-dark ring-1 ring-gold-line';
  return <span className={`badge shrink-0 ${style}`}>{status}</span>;
}

export function GeneralNoteFormModal({ note, onClose, onSaved }) {
  const formId = useId();
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: note?.title || '',
      description: note?.description || '',
      status: note?.status || 'Pending',
    },
  });

  const submit = async (values) => {
    setServerError('');
    try {
      const saved = note ? await generalNoteService.update(note.id, values) : await generalNoteService.create(values);
      onSaved(saved, Boolean(note));
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not save the note.'));
    }
  };

  return (
    <Modal
      open
      title={note ? 'Edit note' : 'Add note'}
      onClose={isSubmitting ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn-primary" disabled={isSubmitting}>
            {isSubmitting && <Spinner className="h-4 w-4" />} {note ? 'Save changes' : 'Add note'}
          </button>
        </>
      }
    >
      <form id={formId} className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
        {serverError && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {serverError}
          </p>
        )}
        <TextField label="Title" placeholder="Enter title" autoFocus error={errors.title?.message} {...register('title')} />
        <TextField
          as="textarea"
          label="Description"
          rows={6}
          placeholder="Write the description…"
          error={errors.description?.message}
          {...register('description')}
        />
        <div>
          <span className="label">Status</span>
          <FilterTabs label="Status" value={watch('status')} onChange={(v) => setValue('status', v)} options={STATUS_OPTIONS} />
        </div>
      </form>
    </Modal>
  );
}

export function GeneralNoteViewModal({ note, busy, onClose, onEdit, onDelete, onToggle }) {
  const done = note.status === 'Completed';
  const edited = new Date(note.updatedAt) - new Date(note.createdAt) > 1000;
  return (
    <Modal
      open
      title="View note"
      onClose={onClose}
      footer={
        <div className="flex w-full items-center gap-2">
          <button type="button" className="btn-secondary mr-auto px-3 text-red-600 hover:bg-red-50 sm:px-4" aria-label="Delete" onClick={() => onDelete(note)} disabled={busy}>
            <Trash2 className="h-4 w-4" /> <span className="hidden sm:inline">Delete</span>
          </button>
          <button type="button" className="btn-secondary px-3 sm:px-4" aria-label="Edit" onClick={() => onEdit(note)} disabled={busy}>
            <Pencil className="h-4 w-4" /> <span className="hidden sm:inline">Edit</span>
          </button>
          <button type="button" className="btn-primary" onClick={() => onToggle(note)} disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : done ? <RotateCcw className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {done ? 'Mark pending' : 'Mark completed'}
          </button>
        </div>
      }
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words text-lg font-semibold text-ink">{note.title}</h3>
        <GeneralNoteBadge status={note.status} />
      </div>
      <p className={`mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed ${note.description ? 'text-ink' : 'text-ink-muted'}`}>
        {note.description || 'No description'}
      </p>
      <div className="mt-5 space-y-1 border-t border-line pt-3 text-xs text-ink-muted">
        <p>Created: {formatDate(note.createdAt, true)}</p>
        {edited && <p>Updated: {formatDate(note.updatedAt, true)}</p>}
      </div>
    </Modal>
  );
}
