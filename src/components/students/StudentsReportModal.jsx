import { useEffect, useMemo, useState } from 'react';
import { Check, Download, FileSpreadsheet, GripVertical, Plus, Trash2 } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { Spinner } from '../common/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import studentService from '../../services/studentService.js';
import settingsService from '../../services/settingsService.js';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import {
  REPORT_FIELD_COLUMNS,
  downloadStudentsReportExcel,
  downloadStudentsReportPdf,
  fetchStudentsForReport,
  reportColumnHeader,
} from '../../utils/studentsReport.js';
import { formatStandard, getErrorMessage } from '../../utils/helpers.js';

let colSeq = 0;
const nextId = () => `col-${Date.now()}-${++colSeq}`;

const DEFAULT_SELECTED = [
  { id: nextId(), type: 'field', key: 'fullName' },
  { id: nextId(), type: 'field', key: 'standard' },
  { id: nextId(), type: 'field', key: 'fatherMobile' },
];

function filterSummary(filters) {
  const parts = [];
  if (filters.search) parts.push(`Search “${filters.search}”`);
  if (filters.standard) parts.push(formatStandard(filters.standard) || filters.standard);
  if (filters.sem) parts.push(`Sem ${filters.sem}`);
  if (filters.batchName) parts.push(`Batch ${filters.batchName}`);
  if (filters.feeStatus) parts.push(filters.feeStatus);
  return parts.length ? parts.join(' · ') : 'All active students';
}

/**
 * Custom column report for the Students list.
 * Uses the page's current filters for which students, and admin-picked columns
 * (including blank columns with a custom header title).
 */
export default function StudentsReportModal({ open, onClose, filters = {} }) {
  const toast = useToast();
  const [selected, setSelected] = useState(DEFAULT_SELECTED);
  const [busy, setBusy] = useState(''); // '' | 'excel' | 'pdf'
  const [dragIndex, setDragIndex] = useState(null);
  const [overIndex, setOverIndex] = useState(null);

  useEffect(() => {
    if (open) {
      setSelected([
        { id: nextId(), type: 'field', key: 'fullName' },
        { id: nextId(), type: 'field', key: 'standard' },
        { id: nextId(), type: 'field', key: 'fatherMobile' },
      ]);
      setBusy('');
      setDragIndex(null);
      setOverIndex(null);
    }
  }, [open]);

  const selectedFieldKeys = useMemo(
    () => new Set(selected.filter((c) => c.type === 'field').map((c) => c.key)),
    [selected],
  );

  if (!open) return null;

  const toggleField = (key) => {
    setSelected((cur) => {
      const exists = cur.some((c) => c.type === 'field' && c.key === key);
      if (exists) return cur.filter((c) => !(c.type === 'field' && c.key === key));
      return [...cur, { id: nextId(), type: 'field', key }];
    });
  };

  const addBlank = () => {
    setSelected((cur) => [...cur, { id: nextId(), type: 'blank', title: '' }]);
  };

  const setBlankTitle = (id, title) => {
    setSelected((cur) => cur.map((c) => (c.id === id ? { ...c, title } : c)));
  };

  const removeColumn = (id) => {
    setSelected((cur) => cur.filter((c) => c.id !== id));
  };

  const onDragStart = (index) => (e) => {
    setDragIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const onDragOver = (index) => (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== index) setOverIndex(index);
  };

  const onDrop = (index) => (e) => {
    e.preventDefault();
    const from = dragIndex;
    setDragIndex(null);
    setOverIndex(null);
    if (from === null || from === index) return;
    setSelected((cur) => {
      const next = [...cur];
      const [item] = next.splice(from, 1);
      next.splice(index, 0, item);
      return next;
    });
  };

  const onDragEnd = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  const download = async (kind) => {
    if (busy) return;
    if (!selected.length) {
      toast.error('Select at least one column.');
      return;
    }
    const blankMissingTitle = selected.some((c) => c.type === 'blank' && !String(c.title || '').trim());
    if (blankMissingTitle) {
      toast.error('Give each blank column a title.');
      return;
    }
    setBusy(kind);
    try {
      const students = await fetchStudentsForReport((q) => studentService.list(q), filters);
      if (!students.length) {
        toast.error('No students match the current filters.');
        return;
      }
      if (kind === 'excel') {
        downloadStudentsReportExcel(students, selected, filters);
      } else {
        const brand = await settingsService
          .getBranding()
          .then((b) => withBranding(b))
          .catch(() => REGISTER_BRAND);
        await downloadStudentsReportPdf(students, selected, filters, brand);
      }
      toast.success(`Report downloaded (${students.length} student${students.length === 1 ? '' : 's'}).`);
      onClose?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create the report.'));
    } finally {
      setBusy('');
    }
  };

  return (
    <Modal
      open
      title="Reports"
      size="md"
      onClose={busy ? undefined : onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <button type="button" className="btn-secondary shrink-0" onClick={onClose} disabled={!!busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-secondary shrink-0"
            onClick={() => download('excel')}
            disabled={!!busy || !selected.length}
          >
            {busy === 'excel' ? <Spinner className="h-4 w-4" /> : <FileSpreadsheet className="h-4 w-4" />} Excel
          </button>
          <button
            type="button"
            className="btn-primary shrink-0"
            onClick={() => download('pdf')}
            disabled={!!busy || !selected.length}
          >
            {busy === 'pdf' ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} PDF
          </button>
        </div>
      }
    >
      <p className="mb-1 text-sm text-ink-muted">
        Students included from current filters:
      </p>
      <p className="mb-4 rounded-lg border border-line bg-canvas px-3 py-2 text-sm font-semibold text-ink">
        {filterSummary(filters)}
      </p>

      <p className="mb-2 text-sm font-semibold text-ink">Columns</p>
      <div className="mb-4 grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
        {REPORT_FIELD_COLUMNS.map((col) => {
          const on = selectedFieldKeys.has(col.key);
          return (
            <label
              key={col.key}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${
                on ? 'border-navy bg-navy/[0.04]' : 'border-line bg-white hover:border-navy/40'
              }`}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleField(col.key)} />
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                  on ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white'
                }`}
                aria-hidden
              >
                {on && <Check className="h-3 w-3" />}
              </span>
              <span className="font-medium text-ink">{col.label}</span>
            </label>
          );
        })}
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Selected order</p>
        <button type="button" className="btn-secondary btn-sm inline-flex items-center gap-1.5" onClick={addBlank} disabled={!!busy}>
          <Plus className="h-3.5 w-3.5" /> Blank column
        </button>
      </div>

      {selected.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-sm text-ink-muted">
          Tick columns above, or add a blank column.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-line">
          {selected.map((col, index) => {
            const isDragging = dragIndex === index;
            const isOver = overIndex === index && dragIndex !== null && dragIndex !== index;
            return (
              <li
                key={col.id}
                draggable={!busy}
                onDragStart={onDragStart(index)}
                onDragOver={onDragOver(index)}
                onDrop={onDrop(index)}
                onDragEnd={onDragEnd}
                className={`flex items-center gap-2 border-b border-line px-2 py-2 last:border-b-0 ${
                  isDragging ? 'bg-navy/[0.04] opacity-60' : isOver ? 'bg-gold-soft/40' : 'bg-white'
                } ${busy ? '' : 'cursor-grab active:cursor-grabbing'}`}
              >
                <span className="flex h-8 w-6 shrink-0 items-center justify-center text-slate-400" aria-hidden>
                  <GripVertical className="h-4 w-4" />
                </span>
                <span className="w-6 shrink-0 text-center text-xs font-semibold tabular-nums text-ink-muted">
                  {index + 1}
                </span>
                {col.type === 'blank' ? (
                  <input
                    type="text"
                    className="input h-9 min-w-0 flex-1"
                    placeholder="Blank column title (e.g. Sign)"
                    value={col.title}
                    maxLength={40}
                    onChange={(e) => setBlankTitle(col.id, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label="Blank column title"
                  />
                ) : (
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                    {reportColumnHeader(col)}
                  </span>
                )}
                <button
                  type="button"
                  className="icon-btn hover:bg-red-50 hover:text-red-600"
                  title="Remove column"
                  aria-label="Remove column"
                  disabled={!!busy}
                  onClick={() => removeColumn(col.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
