import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { Spinner } from '../common/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import settingsService from '../../services/settingsService.js';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import { buildStudentPdf, printPdf, studentPdfFileName } from '../../utils/studentPdf.js';
import { getErrorMessage } from '../../utils/helpers.js';

/** "Download PDF" / "Print" buttons for the student's complete fee history (letterhead = register header). */
export default function FeeStatementActions({ student, payments, disabled }) {
  const toast = useToast();
  const [busy, setBusy] = useState(''); // '' | 'download' | 'print'

  const run = async (kind) => {
    if (busy || !student) return;
    setBusy(kind);
    try {
      // Institute name + logo saved in Settings -> Branding (falls back to the defaults).
      const brand = await settingsService
        .getBranding()
        .then((b) => withBranding(b))
        .catch(() => REGISTER_BRAND);
      const sections = { fees: true };
      const doc = await buildStudentPdf({ student, payments: payments || [], brand, sections });
      if (kind === 'print') printPdf(doc);
      else doc.save(studentPdfFileName(student, sections));
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not create the fee statement PDF.'));
    } finally {
      setBusy('');
    }
  };

  const off = disabled || !!busy;
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-secondary" onClick={() => run('print')} disabled={off}>
        {busy === 'print' ? <Spinner className="h-4 w-4" /> : <Printer className="h-4 w-4" />} Print
      </button>
      <button type="button" className="btn-secondary" onClick={() => run('download')} disabled={off}>
        {busy === 'download' ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Download PDF
      </button>
    </div>
  );
}
