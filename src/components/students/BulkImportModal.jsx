import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useStandards } from '../../context/StandardsContext.jsx';
import studentService from '../../services/studentService.js';
import { buildStudentPayload } from '../../utils/studentForm.js';
import { downloadSampleExcel, isExcelFile, parseStudentsExcel } from '../../utils/bulkExcel.js';
import { downloadBulkFormPdfZip, withFeeSnapshot } from '../../utils/admissionFormPdf.js';
import { getErrorMessage, normalizeStudent } from '../../utils/helpers.js';

export default function BulkImportModal({ open, onClose, onDone }) {
  const toast = useToast();
  const { standards: STD_OPTIONS } = useStandards();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState('');
  const [status, setStatus] = useState('');
  const [errors, setErrors] = useState([]);
  const [summary, setSummary] = useState(null);

  const resetFile = () => {
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleClose = () => {
    if (busy) return;
    setStatus('');
    setErrors([]);
    setSummary(null);
    setFileName('');
    setDragging(false);
    resetFile();
    onClose?.();
  };

  const onFile = async (file) => {
    if (!file) return;
    if (!isExcelFile(file)) {
      setErrors([]);
      setSummary(null);
      setFileName('');
      setStatus('Please upload an Excel file (.xlsx or .xls). Download the sample first.');
      resetFile();
      return;
    }

    setBusy(true);
    setSummary(null);
    setErrors([]);
    setFileName(file.name);
    setStatus(`Reading Excel: ${file.name}`);

    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseStudentsExcel(buffer, { standards: STD_OPTIONS });
      const parseErrors = [...parsed.errors];

      if (!parsed.rows.length) {
        setErrors(parseErrors);
        setStatus('No valid student rows found in that Excel file.');
        return;
      }

      const created = [];
      const createErrors = [];

      for (let i = 0; i < parsed.rows.length; i += 1) {
        const row = parsed.rows[i];
        const label = row.data.name || `Row ${row.index}`;
        setStatus(`Saving student ${i + 1} of ${parsed.rows.length}: ${label}`);
        try {
          const payload = buildStudentPayload(row.data, { mode: 'create' });
          const result = await studentService.create(payload);
          const student = normalizeStudent(result?.student ?? result);
          created.push({
            student,
            data: withFeeSnapshot(row.data, student),
          });
        } catch (err) {
          createErrors.push(`Row ${row.index} (${label}): ${getErrorMessage(err, 'Could not save.')}`);
        }
      }

      const allErrors = [...parseErrors, ...createErrors];
      setErrors(allErrors);

      if (!created.length) {
        setStatus('No students were saved. Fix the errors below and try again.');
        setSummary({ saved: 0, failed: createErrors.length, zip: '' });
        return;
      }

      setStatus(`Creating ${created.length} filled form PDF${created.length === 1 ? '' : 's'}…`);
      const zipName = await downloadBulkFormPdfZip(created, ({ current, total, label }) => {
        setStatus(`Creating PDF ${current} of ${total}: ${label}`);
      });

      setSummary({
        saved: created.length,
        failed: createErrors.length,
        zip: zipName,
      });
      setStatus(
        `Saved ${created.length} student${created.length === 1 ? '' : 's'} and downloaded ${zipName}` +
          (createErrors.length ? ` (${createErrors.length} row${createErrors.length === 1 ? '' : 's'} failed)` : ''),
      );
      toast.success(
        `${created.length} student${created.length === 1 ? '' : 's'} added. Admission forms ZIP downloaded.`,
      );
      onDone?.({ saved: created.length });
    } catch (err) {
      setStatus(getErrorMessage(err, 'Bulk import failed.'));
      toast.error(getErrorMessage(err, 'Bulk import failed.'));
    } finally {
      setBusy(false);
      resetFile();
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? undefined : handleClose}
      title="Bulk add students"
      size="lg"
      footer={
        <>
          <button
            type="button"
            className="btn-secondary mr-auto"
            onClick={downloadSampleExcel}
            disabled={busy}
          >
            <Download className="h-4 w-4" /> Download sample Excel
          </button>
          <button type="button" className="btn-secondary" onClick={handleClose} disabled={busy}>
            Close
          </button>
          <button type="button" className="btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
            {busy ? 'Working…' : 'Upload Excel & import'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-ink-muted">
          Download the sample Excel, fill one student per row (First Name, Surname, Std from Settings, Sem 1 or 2 required), then
          upload it. Each valid row is saved, and filled admission form PDFs for successful students download as a ZIP.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!busy) setDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!busy) setDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDragging(false);
            if (busy) return;
            void onFile(e.dataTransfer.files?.[0]);
          }}
          className={`flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40 disabled:cursor-not-allowed disabled:opacity-60 ${
            dragging
              ? 'border-gold bg-gold-soft/60'
              : 'border-line bg-canvas-soft/70 hover:border-gold-line hover:bg-gold-soft/40'
          }`}
        >
          <span
            className={`flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${
              dragging ? 'bg-white text-gold-dark ring-gold-line' : 'bg-white text-navy ring-line'
            }`}
          >
            {busy ? <Spinner className="h-6 w-6 text-gold-dark" /> : <FileSpreadsheet className="h-7 w-7" strokeWidth={1.6} />}
          </span>
          <div className="max-w-sm">
            <p className="text-sm font-semibold text-ink">
              {dragging ? 'Drop Excel file here' : 'Drag & drop Excel file here'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              or click to browse · .xlsx / .xls
            </p>
            {fileName ? (
              <p className="mt-3 truncate rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-navy">
                {fileName}
              </p>
            ) : null}
          </div>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          hidden
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
          }}
        />

        {status ? (
          <p className="rounded-xl border border-line bg-canvas-soft px-3 py-2 text-sm text-ink" role="status">
            {status}
          </p>
        ) : null}

        {summary ? (
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
              <p className="section-label">Saved</p>
              <p className="mt-1 text-lg font-semibold text-ink">{summary.saved}</p>
            </div>
            <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
              <p className="section-label">Failed</p>
              <p className="mt-1 text-lg font-semibold text-ink">{summary.failed}</p>
            </div>
            <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm">
              <p className="section-label">ZIP</p>
              <p className="mt-1 truncate text-sm font-semibold text-ink" title={summary.zip || '—'}>
                {summary.zip || '—'}
              </p>
            </div>
          </div>
        ) : null}

        {errors.length ? (
          <ul className="max-h-48 list-disc space-y-1 overflow-y-auto rounded-xl border border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-700">
            {errors.slice(0, 12).map((error) => (
              <li key={error}>{error}</li>
            ))}
            {errors.length > 12 ? <li>…and {errors.length - 12} more</li> : null}
          </ul>
        ) : null}

        <p className="text-xs leading-relaxed text-ink-muted">
          Fee for each Std + Sem comes from <strong>Fee Master</strong>. Set fees there before importing. Photos are not
          imported from Excel.
        </p>
      </div>
    </Modal>
  );
}
