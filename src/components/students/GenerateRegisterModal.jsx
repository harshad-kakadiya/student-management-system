import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, CalendarDays, ClipboardList, Download, Printer, Users, X } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import studentService from '../../services/studentService.js';
import dashboardService from '../../services/dashboardService.js';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import settingsService from '../../services/settingsService.js';
import RegisterHeader, { HEADER_H, HEADER_W } from './RegisterHeader.jsx';
import { renderHeaderPng } from './registerHeaderRaster.js';
import { useStandards } from '../../context/StandardsContext.jsx';
import { formatStandard, getErrorMessage } from '../../utils/helpers.js';

const DAY_COLS = Array.from({ length: 32 }, (_, i) => i + 1); // 1–31 labeled; 32nd header blank

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

const BRAND_RGB = {
  navy: hexToRgb(REGISTER_BRAND.colors.navy),
  gold: hexToRgb(REGISTER_BRAND.colors.gold),
  metaBg: hexToRgb(REGISTER_BRAND.colors.metaBg),
  metaBorder: hexToRgb(REGISTER_BRAND.colors.metaBorder),
};

function titleCaseWord(word) {
  const w = String(word || '').trim();
  if (!w) return '';
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function titleCaseName(value) {
  return String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(titleCaseWord)
    .join(' ');
}

function registerName(s) {
  const surname = titleCaseName(s.surname);
  const first = titleCaseName(s.firstName);
  const father = titleCaseName(s.fatherName);
  const built = [surname, first, father].filter(Boolean).join(' ');
  return built || titleCaseName(s.fullName) || '—';
}

function batchLabel(s) {
  return String(s.batchName || '').trim();
}

/** A → 0, B → 1, other batches follow alphabetically, no batch last. */
function batchRank(s) {
  const b = batchLabel(s).toUpperCase();
  if (!b) return 1e6;
  if (b === 'A') return 0;
  if (b === 'B') return 1;
  return 2 + b.charCodeAt(0) / 1000;
}

function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
}

function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

async function fetchAllForStandard(standard) {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await studentService.list({ standard, page, limit: 100 });
    all.push(...(res.students || []));
    totalPages = Math.max(1, res.totalPages || 1);
    page += 1;
  } while (page <= totalPages);
  return all;
}

export default function GenerateRegisterModal({ open, onClose }) {
  const { compareStandards } = useStandards();
  const [step, setStep] = useState('select');
  const [selected, setSelected] = useState(() => new Set());
  const [month, setMonth] = useState(currentYearMonth);
  const [students, setStudents] = useState([]);
  const [brand, setBrand] = useState(REGISTER_BRAND);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Only standards that actually have students (loaded each time the dialog opens).
  const [standards, setStandards] = useState([]);
  const [standardsLoading, setStandardsLoading] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setStandardsLoading(true);
    dashboardService
      .getStandards()
      .then((list) => {
        if (!active) return;
        const names = list
          .filter((s) => s.studentCount > 0)
          .map((s) => String(s.standard))
          .sort(compareStandards);
        setStandards(names);
        // Drop any previously selected standard that no longer has students.
        setSelected((prev) => new Set([...prev].filter((s) => names.includes(s))));
      })
      .catch(() => active && setStandards([]))
      .finally(() => active && setStandardsLoading(false));
    return () => {
      active = false;
    };
  }, [open, compareStandards]);

  const reset = useCallback(() => {
    setStep('select');
    setSelected(new Set());
    setMonth(currentYearMonth());
    setStudents([]);
    setLoading(false);
    setError('');
  }, []);

  const handleClose = () => {
    reset();
    onClose?.();
  };

  const toggleStd = (std) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(std)) next.delete(std);
      else next.add(std);
      return next;
    });
  };

  const selectAll = () => setSelected(new Set(standards));
  const clearAll = () => setSelected(new Set());

  const selectedList = useMemo(() => [...selected].sort((a, b) => Number(a) - Number(b)), [selected]);

  const buildRegisterPdf = async () => {
    const [{ jsPDF }, { default: autoTable }] = await Promise.all([
      import('jspdf'),
      import('jspdf-autotable'),
    ]);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const marginX = 6;
    const usableW = pageW - marginX * 2;
    let y = 3;

    // Letterhead: the same SVG design as the preview, rasterised sharply (fonts + logo embedded)
    try {
      const header = await renderHeaderPng({ brand, scale: 3 });
      const headerW = usableW + 1;
      const headerH = (headerW * HEADER_H) / HEADER_W;
      doc.addImage(header.dataUrl, 'PNG', marginX - 0.5, y, headerW, headerH, undefined, 'FAST');
      y += headerH + 2;
    } catch {
      y += 2;
    }

    // Meta bar
    const metaH = 10;
    doc.setFillColor(...BRAND_RGB.metaBg);
    doc.setDrawColor(...BRAND_RGB.metaBorder);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, usableW, metaH, 1.4, 1.4, 'FD');

    const colW = usableW / 3;
    const stdLabel = selectedList.length === 1 ? 'Standard' : 'Standards';
    const metaItems = [
      { label: 'Month:', value: monthLabel(month) },
      { label: `${stdLabel}:`, value: selectedList.join(', ') },
      { label: 'Students:', value: String(students.length) },
    ];

    metaItems.forEach((item, i) => {
      const colLeft = marginX + colW * i;
      if (i > 0) {
        doc.setDrawColor(...BRAND_RGB.metaBorder);
        doc.setLineWidth(0.3);
        doc.line(colLeft, y + 2, colLeft, y + metaH - 2);
      }
      const textY = y + metaH / 2 + 1.15;
      const label = item.label;
      const value = item.value;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...BRAND_RGB.navy);
      const pairW = doc.getTextWidth(`${label} ${value}`);
      const textX = colLeft + (colW - pairW) / 2;
      doc.text(label, textX, textY);
      const lw = doc.getTextWidth(`${label} `);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 40, 60);
      doc.text(value, textX + lw, textY);
    });

    y += metaH + 3;
    doc.setTextColor(0);

    const head = ['Student name', 'Batch', 'Contact', ...DAY_COLS.map((d) => (d === 32 ? '' : String(d)))];
    const body = students.map((s) => [
      registerName(s),
      batchLabel(s) || '—',
      String(s.motherMobile || '—'),
      ...DAY_COLS.map(() => ''),
    ]);

    const nameW = usableW * 0.16;
    const batchW = usableW * 0.04;
    const contactW = usableW * 0.08;
    const dayW = (usableW - nameW - batchW - contactW) / 32;
    const columnStyles = {
      0: { cellWidth: nameW, halign: 'left', fontStyle: 'bold', fontSize: 9.5 },
      1: { cellWidth: batchW, halign: 'center', fontStyle: 'bold', fontSize: 9 },
      2: { cellWidth: contactW, halign: 'left', fontStyle: 'bold', fontSize: 9 },
    };
    for (let i = 0; i < 32; i += 1) {
      columnStyles[i + 3] = { cellWidth: dayW, halign: 'center', fontSize: 8 };
    }

    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      theme: 'grid',
      styles: {
        fontSize: 8,
        cellPadding: 0.8,
        lineColor: [30, 41, 59],
        lineWidth: 0.15,
        textColor: [15, 23, 42],
        valign: 'middle',
        overflow: 'linebreak',
        minCellHeight: 7,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: 8,
        halign: 'center',
      },
      columnStyles,
      margin: { left: marginX, right: marginX, top: 8, bottom: 6 },
      tableWidth: usableW,
    });

    return doc;
  };

  const pdfFileName = () => `attendance-register-${month}-std-${selectedList.join('-')}.pdf`;

  /** Print via hidden iframe — no new tab; PDF has no browser date/URL headers. */
  const handlePrint = async () => {
    if (!students.length) return;
    const doc = await buildRegisterPdf();
    doc.autoPrint();
    const blobUrl = doc.output('bloburl');

    document.getElementById('register-print-frame')?.remove();

    const frame = document.createElement('iframe');
    frame.id = 'register-print-frame';
    frame.title = 'Print register';
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    frame.src = blobUrl;
    document.body.appendChild(frame);

    const cleanup = () => {
      setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(blobUrl);
      }, 120_000);
    };
    frame.addEventListener('load', cleanup, { once: true });
  };

  const handleDownload = async () => {
    if (!students.length) return;
    const doc = await buildRegisterPdf();
    doc.save(pdfFileName());
  };

  const goPreview = async () => {
    if (!selectedList.length) return;
    setLoading(true);
    setError('');
    try {
      // Fetch each selected standard separately (reliable filter), then merge.
      // Institute name + logo saved in Settings -> Branding (falls back to the defaults).
      const brandingPromise = settingsService
        .getBranding()
        .then((b) => withBranding(b))
        .catch(() => REGISTER_BRAND);
      const chunks = await Promise.all(selectedList.map((std) => fetchAllForStandard(std)));
      setBrand(await brandingPromise);
      const allowed = new Set(selectedList.map(String));
      const merged = chunks
        .flat()
        .filter((s) => allowed.has(String(s.standard ?? s.std ?? '')))
        .sort((a, b) => {
          const sa = compareStandards(a.standard, b.standard);
          if (sa !== 0) return sa;
          // Batch A first, then B, then any other batch; students without a batch last.
          const ba = batchRank(a);
          const bb = batchRank(b);
          if (ba !== bb) return ba - bb;
          return String(a.fullName || '').localeCompare(String(b.fullName || ''), undefined, { sensitivity: 'base' });
        });
      setStudents(merged);
      setStep('preview');
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load students for the register.'));
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  if (step === 'select') {
    return (
      <Modal
        open
        title="Generate student register"
        onClose={handleClose}
        size="md"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={handleClose}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={goPreview} disabled={!selectedList.length || loading}>
              {loading && <Spinner className="h-4 w-4" />} Next
            </button>
          </>
        }
      >
        <p className="mb-4 text-sm text-ink-muted">
          Select the standards to include. The register lists each student with 32 day columns for attendance.
        </p>

        <label className="label">Month</label>
        <input type="month" className="input mb-4" value={month} onChange={(e) => setMonth(e.target.value)} />

        <div className="mb-2 flex items-center justify-between">
          <span className="label mb-0">Standards</span>
          <div className="flex gap-2">
            <button type="button" className="text-xs font-semibold text-navy hover:underline" onClick={selectAll}>
              Select all
            </button>
            <button type="button" className="text-xs font-semibold text-slate-500 hover:underline" onClick={clearAll}>
              Clear
            </button>
          </div>
        </div>

        {standardsLoading && !standards.length ? (
          <p className="py-3 text-sm text-ink-muted">Loading standards…</p>
        ) : !standards.length ? (
          <p className="rounded-lg border border-line bg-canvas px-3 py-3 text-sm text-ink-muted">
            No students added yet. Add students first to generate a register.
          </p>
        ) : null}

        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {standards.map((std) => {
            const on = selected.has(std);
            return (
              <label
                key={std}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                  on ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy/40'
                }`}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleStd(std)} />
                {formatStandard(std)}
              </label>
            );
          })}
        </div>

        {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </Modal>
    );
  }

  return createPortal(
    <div className="register-preview-root fixed inset-0 z-[110] flex flex-col bg-slate-200">
      <header className="register-no-print flex shrink-0 items-center justify-between gap-3 border-b border-line bg-white px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-ink">Student register preview</h2>
          <p className="truncate text-xs text-ink-muted">
            {monthLabel(month)} · {selectedList.map(formatStandard).join(', ')} · {students.length} student
            {students.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="btn-secondary" onClick={() => setStep('select')}>
            Back
          </button>
          <button type="button" className="btn-primary" onClick={handlePrint} disabled={!students.length}>
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" className="btn-secondary" onClick={handleDownload} disabled={!students.length}>
            <Download className="h-4 w-4" /> Download
          </button>
          <button type="button" className="icon-btn" onClick={handleClose} aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="register-preview-scroll min-h-0 flex-1 overflow-auto p-3 sm:p-5">
        {loading ? (
          <LoadingState label="Loading register…" />
        ) : error ? (
          <ErrorState message={error} onRetry={goPreview} />
        ) : students.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No students in selected standards"
            description="Pick different standards or add students first."
            action={
              <button type="button" className="btn-secondary btn-sm" onClick={() => setStep('select')}>
                Back to standards
              </button>
            }
          />
        ) : (
          <div className="register-a4 register-sheet mx-auto bg-white shadow-lg">
            <div className="register-print-header">
              <RegisterHeader brand={brand} />

              <div className="register-meta-bar">
                <div className="register-meta-item">
                  <CalendarDays className="register-meta-icon" aria-hidden />
                  <span>
                    <span className="register-meta-label">Month:</span> {monthLabel(month)}
                  </span>
                </div>
                <div className="register-meta-item">
                  <BookOpen className="register-meta-icon" aria-hidden />
                  <span>
                    <span className="register-meta-label">
                      {selectedList.length === 1 ? 'Standard' : 'Standards'}:
                    </span>{' '}
                    {selectedList.join(', ')}
                  </span>
                </div>
                <div className="register-meta-item">
                  <Users className="register-meta-icon" aria-hidden />
                  <span>
                    <span className="register-meta-label">Students:</span> {students.length}
                  </span>
                </div>
              </div>
            </div>
            <table className="register-table w-full border-collapse table-fixed">
              <colgroup>
                <col className="register-col-name" />
                <col className="register-col-batch" />
                <col className="register-col-mobile" />
                {DAY_COLS.map((d) => (
                  <col key={d} className="register-col-day" />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th className="register-th register-th-name">Student name</th>
                  <th className="register-th register-th-batch">Batch</th>
                  <th className="register-th register-th-contact">Contact</th>
                  {DAY_COLS.map((d) => (
                    <th key={d} className="register-th register-th-day">
                      {d === 32 ? '' : d}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="register-td register-td-name">{registerName(s)}</td>
                    <td className="register-td register-td-batch">{batchLabel(s) || '—'}</td>
                    <td className="register-td register-td-contact">{s.motherMobile || '—'}</td>
                    {DAY_COLS.map((d) => (
                      <td key={d} className="register-td register-day-cell" />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}








