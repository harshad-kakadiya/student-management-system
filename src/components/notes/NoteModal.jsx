import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Modal from '../common/Modal.jsx';
import { TextField } from '../common/FormField.jsx';
import { Spinner } from '../common/States.jsx';
import noteService from '../../services/noteService.js';
import { getErrorMessage, toDateInput } from '../../utils/helpers.js';

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200, 'Keep the title under 200 characters'),
  content: z.string().trim().min(1, 'Write a note').max(5000, 'Keep notes under 5000 characters'),
  reminderDate: z.string().optional(),
});

export default function NoteModal({ open, studentId, note, onClose, onSaved }) {
  const editing = Boolean(note);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { title: '', content: '', reminderDate: '' } });

  useEffect(() => {
    if (!open) return;
    setServerError('');
    reset({
      title: note?.title || '',
      content: note?.content || note?.description || '',
      reminderDate: toDateInput(note?.reminderDate),
    });
  }, [open, note, reset]);

  const submit = async (values) => {
    setServerError('');
    try {
      const payload = {
        title: values.title,
        description: values.content,
        reminderDate: values.reminderDate || null,
      };
      if (editing) await noteService.update(studentId, note.id, payload);
      else await noteService.create(studentId, payload);
      await onSaved?.(editing ? 'Note updated.' : 'Note added.');
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not save the note.'));
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? 'Edit note' : 'Add note'}
      onClose={isSubmitting ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={isSubmitting}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleSubmit(submit)(e);
            }}
          >
            {isSubmitting && <Spinner className="h-4 w-4" />} {editing ? 'Save changes' : 'Add note'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {serverError && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{serverError}</p>}
        <TextField label="Title" placeholder="e.g. Fee follow-up" error={errors.title?.message} {...register('title')} />
        <TextField as="textarea" label="Description" rows={4} placeholder="Write the note…" error={errors.content?.message} {...register('content')} />
        <TextField
          label="Reminder date (optional)"
          type="date"
          hint="An unresolved note appears in Notifications once its reminder date arrives."
          error={errors.reminderDate?.message}
          {...register('reminderDate')}
        />
      </div>
    </Modal>
  );
}
