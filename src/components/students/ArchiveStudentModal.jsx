import { useEffect, useState } from 'react';
import { Archive } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import studentService from '../../services/studentService.js';
import { getErrorMessage } from '../../utils/helpers.js';

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD (local)

/** Moves a student to "Former Students": nothing is deleted, the record just leaves the Students list. */
export default function ArchiveStudentModal({ open, student, onClose, onDone }) {
  const [leftAt, setLeftAt] = useState(today());
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setLeftAt(today());
      setReason('');
      setError('');
      setBusy(false);
    }
  }, [open, student?.id]);

  const submit = async () => {
    if (!student) return;
    setBusy(true);
    setError('');
    try {
      await studentService.archive(student.id, { leftAt, reason: reason.trim() });
      onDone?.(student);
    } catch (e) {
      setError(getErrorMessage(e, 'Could not archive the student.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Move to Former Students"
      onClose={busy ? undefined : onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={busy || !leftAt}>
            {busy ? <Spinner className="h-4 w-4" /> : <Archive className="h-4 w-4" />} Archive
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm leading-relaxed text-ink-muted">
        <span className="font-semibold text-ink">{student?.fullName || 'This student'}</span> will no longer appear in
        Students, the dashboard or the register. All details, fees and notes stay saved under Former Students, and you can
        restore the student any time.
      </p>

      <label className="label" htmlFor="left-at">Leaving date</label>
      <input id="left-at" type="date" className="input mb-4" value={leftAt} max={today()} onChange={(e) => setLeftAt(e.target.value)} />

      <label className="label" htmlFor="left-reason">Reason</label>
      <input
        id="left-reason"
        className="input"
        value={reason}
        maxLength={500}
        placeholder="Why did the student leave? (optional)"
        onChange={(e) => setReason(e.target.value)}
      />

      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </Modal>
  );
}
