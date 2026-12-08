import { Archive, ArrowDown, ArrowUp, ArrowUpDown, Download, Eye, FileDown, FileText, Pencil } from 'lucide-react';
import { Avatar, FeeStatusBadge } from '../common/Badges.jsx';
import { formatCurrency } from '../../utils/helpers.js';

function nextSort(sortBy, sortDir, key) {
  if (sortBy !== key) return { sortBy: key, sortDir: 'asc' };
  if (sortDir === 'asc') return { sortBy: key, sortDir: 'desc' };
  return { sortBy: '', sortDir: '' };
}

function SortIcon({ active, dir }) {
  if (!active) return <ArrowUpDown className="h-3 w-3 shrink-0 opacity-45" aria-hidden />;
  if (dir === 'asc') return <ArrowUp className="h-3 w-3 shrink-0 text-navy" aria-hidden />;
  return <ArrowDown className="h-3 w-3 shrink-0 text-navy" aria-hidden />;
}

function ColumnTh({ label, align = 'left', sortKey, sortBy, sortDir, onSort }) {
  const sorted = Boolean(sortKey && sortBy === sortKey);
  const alignCls = align === 'right' ? 'text-right' : '';

  if (!sortKey) {
    return <th className={`th ${alignCls}`}>{label}</th>;
  }

  const applySort = () => onSort?.(nextSort(sortBy, sortDir, sortKey));

  return (
    <th
      className={`th ${alignCls} cursor-pointer select-none hover:text-ink`}
      onClick={applySort}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          applySort();
        }
      }}
      tabIndex={0}
      title={`Sort by ${label}`}
      aria-sort={sorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <span className={`inline-flex items-center gap-1 ${align === 'right' ? 'justify-end' : ''}`}>
        {label}
        <SortIcon active={sorted} dir={sortDir} />
      </span>
    </th>
  );
}

export default function StudentsTable({
  students,
  sortBy = '',
  sortDir = '',
  onSort,
  onView,
  onForm,
  onEdit,
  onDownload,
  onFormPdf,
  downloadingId = '',
  onArchive,
}) {
  const thProps = { sortBy, sortDir, onSort };

  return (
    <div className="students-table-wrap">
      <table className="students-table w-full border-collapse">
        <thead className="border-b border-line bg-canvas">
          <tr>
            <th className="th">Profile</th>
            <ColumnTh label="First Name" sortKey="firstName" {...thProps} />
            <ColumnTh label="Surname" sortKey="surname" {...thProps} />
            <ColumnTh label="Standard" sortKey="standard" {...thProps} />
            <ColumnTh label="Sem" sortKey="sem" {...thProps} />
            <ColumnTh label="Batch Name" sortKey="batchName" {...thProps} />
            <ColumnTh label="Father's Contact" sortKey="fatherMobile" {...thProps} />
            <ColumnTh label="Mother's Contact" sortKey="motherMobile" {...thProps} />
            <ColumnTh label="Total Fee" sortKey="totalFee" align="right" {...thProps} />
            <ColumnTh label="Paid Fee" sortKey="paidFee" align="right" {...thProps} />
            <ColumnTh label="Remaining" sortKey="remainingFee" align="right" {...thProps} />
            <ColumnTh label="Fee Status" sortKey="feeStatus" {...thProps} />
            <th className="th text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {students.map((s) => (
            <tr key={s.id} className="transition hover:bg-canvas/80">
              <td className="td">
                <Avatar src={s.profileImage} first={s.firstName} last={s.surname} />
              </td>
              <td className="td">
                <button type="button" className="font-semibold text-ink hover:text-gold-dark" onClick={() => onView(s)}>
                  {s.firstName || '—'}
                </button>
              </td>
              <td className="td">{s.surname || '—'}</td>
              <td className="td">{s.standard || '—'}</td>
              <td className="td">{s.sem || '—'}</td>
              <td className="td">{s.batchName || '—'}</td>
              <td className="td whitespace-nowrap tabular-nums">{s.fatherMobile || '—'}</td>
              <td className="td whitespace-nowrap tabular-nums">{s.motherMobile || '—'}</td>
              <td className="td text-right tabular-nums">{formatCurrency(s.totalFee)}</td>
              <td className="td text-right tabular-nums text-emerald-700">{formatCurrency(s.paidFee)}</td>
              <td className="td text-right font-semibold tabular-nums">{formatCurrency(s.remainingFee)}</td>
              <td className="td">
                <FeeStatusBadge status={s.feeStatus} />
              </td>
              <td className="td">
                <div className="flex items-center justify-end gap-0.5">
                  <button type="button" className="icon-btn" title="View profile" aria-label={`View profile of ${s.fullName}`} onClick={() => onView(s)}>
                    <Eye className="h-4 w-4" />
                  </button>
                  <button type="button" className="icon-btn" title="View admission form" aria-label={`View admission form of ${s.fullName}`} onClick={() => onForm(s)}>
                    <FileText className="h-4 w-4" />
                  </button>
                  <button type="button" className="icon-btn" title="Download PDF" aria-label={`Download PDF of ${s.fullName}`} onClick={() => onDownload(s)}>
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Download admission form PDF"
                    aria-label={`Download admission form PDF of ${s.fullName}`}
                    disabled={downloadingId === s.id}
                    onClick={() => onFormPdf(s)}
                  >
                    <FileDown className={`h-4 w-4 ${downloadingId === s.id ? 'animate-pulse opacity-50' : ''}`} />
                  </button>
                  <button type="button" className="icon-btn" title="Edit form" aria-label={`Edit ${s.fullName}`} onClick={() => onEdit(s)}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn hover:bg-amber-50 hover:text-amber-700"
                    title="Move to Former Students"
                    aria-label={`Archive ${s.fullName}`}
                    onClick={() => onArchive(s)}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
