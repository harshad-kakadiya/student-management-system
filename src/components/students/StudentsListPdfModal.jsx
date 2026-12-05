import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import studentService from '../../services/studentService.js';
import settingsService from '../../services/settingsService.js';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import { buildStudentsListPdf, studentsListFileName } from '../../utils/studentsListPdf.js';
import { printPdf } from '../../utils/studentPdf.js';
import { getErrorMessage } from '../../utils/helpers.js';

async function fetchAllActiveStudents() {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await studentService.list({ page, limit: 100 });
    all.push(...(res.students || []));
    totalPages = Math.max(1, res.totalPages || 1);
    page += 1;
  } while (page <= totalPages);
  return all;
}

/** Download / print every active student, grouped by Standard. */
export default function StudentsListPdfModal({ open, onClose }) {
  const toast = useToast();
  const [busy, setBusy] = useState(''); // '' | 'download' | 'print'

  if (!open) return null;

  const run = async (kind) => {
    if (busy) return;
    setBusy(kind);
    try {
      const [students, brand] = await Promise.all([
        fetchAllActiveStudents(),
        settingsService
          .getBranding()
          .then((b) => withBranding(b))
          .catch(() => REGISTER_BRAND),
      ]);
      if (!students.length) {
        toast.error('No students to include in the PDF.');
        return;
      }
      const doc = await buildStudentsListPdf({ students, brand });
      if (kind === 'print') printPdf(doc);
      else doc.save(studentsListFileName());
      onClose?.();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not create the students PDF.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <Modal
      open
      title="All students PDF"
      size="sm"
      onClose={busy ? undefined : onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
          <button type="button" className="btn-secondary" onClick={() => run('print')} disabled={!!busy}>
            {busy === 'print' ? <Spinner className="h-4 w-4" /> : <Printer className="h-4 w-4" />} Print
          </button>
          <button type="button" className="btn-primary" onClick={() => run('download')} disabled={!!busy}>
            {busy === 'download' ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Download PDF
          </button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">
        Portrait PDF of every active student. Full Name includes the father&apos;s name. Same-standard students stay
        together. Ends with a grand total of Total Fee, Paid Fee and Remaining across all standards.
      </p>
    </Modal>
  );
}
