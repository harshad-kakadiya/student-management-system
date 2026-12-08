import { useEffect, useState } from 'react';
import { Check, Download, Printer } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import studentService from '../../services/studentService.js';
import paymentService from '../../services/paymentService.js';
import noteService from '../../services/noteService.js';
import settingsService from '../../services/settingsService.js';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import { buildStudentPdf, printPdf, studentPdfFileName } from '../../utils/studentPdf.js';
import { getErrorMessage } from '../../utils/helpers.js';

const OPTIONS = [
  { key: 'personal', label: 'Personal details', hint: 'Student and parents details' },
  { key: 'notes', label: 'Notes', hint: 'All notes and reminders' },
  { key: 'fees', label: 'Fees', hint: 'Semester-wise fee history with all payments' },
];

const ALL = { personal: true, notes: true, fees: true };

/** Choose what to include, then print / download one PDF for the student. */
export default function StudentPdfModal({ open, student, onClose }) {
  const toast = useToast();
  const [sections, setSections] = useState(ALL);
  const [busy, setBusy] = useState(''); // '' | 'download' | 'print'

  useEffect(() => {
    if (open) setSections(ALL);
  }, [open, student?.id]);

  if (!open || !student) return null;

  const anySelected = Object.values(sections).some(Boolean);
  const toggle = (key) => setSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const run = async (kind) => {
    if (busy || !anySelected) return;
    setBusy(kind);
    try {
      // Always read fresh data so the PDF matches what is saved right now.
      const [full, payments, notes, brand] = await Promise.all([
        studentService.get(student.id),
        sections.fees ? paymentService.list(student.id) : Promise.resolve([]),
        sections.notes ? noteService.list(student.id) : Promise.resolve([]),
        settingsService
          .getBranding()
          .then((b) => withBranding(b))
          .catch(() => REGISTER_BRAND),
      ]);
      const doc = await buildStudentPdf({ student: full, payments, notes, brand, sections });
      if (kind === 'print') printPdf(doc);
      else doc.save(studentPdfFileName(full, sections));
      onClose?.();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not create the PDF.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <Modal
      open
      title="Student PDF"
      size="md"
      onClose={busy ? undefined : onClose}
      footer={
        <div className="flex w-full flex-nowrap items-center justify-end gap-2">
          <button type="button" className="btn-secondary shrink-0" onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
          <button type="button" className="btn-secondary shrink-0" onClick={() => run('print')} disabled={!anySelected || !!busy}>
            {busy === 'print' ? <Spinner className="h-4 w-4" /> : <Printer className="h-4 w-4" />} Print
          </button>
          <button type="button" className="btn-primary shrink-0" onClick={() => run('download')} disabled={!anySelected || !!busy}>
            {busy === 'download' ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Download PDF
          </button>
        </div>
      }
    >
      <p className="mb-1 text-sm font-semibold text-ink">{student.fullName}</p>
      <p className="mb-4 text-sm text-ink-muted">Select what to include in the PDF.</p>

      <div className="space-y-2">
        {OPTIONS.map((o) => {
          const on = !!sections[o.key];
          return (
            <label
              key={o.key}
              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
                on ? 'border-navy bg-navy/[0.04]' : 'border-line bg-white hover:border-navy/40'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(o.key)} />
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                  on ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white'
                }`}
                aria-hidden
              >
                {on && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{o.label}</span>
                <span className="block text-xs text-ink-muted">{o.hint}</span>
              </span>
            </label>
          );
        })}
      </div>
      {!anySelected && <p className="mt-3 text-xs text-red-600">Select at least one option.</p>}
    </Modal>
  );
}
