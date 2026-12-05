import { Archive, Download, Eye, FileText, Pencil } from 'lucide-react';
import { Avatar, FeeStatusBadge } from '../common/Badges.jsx';
import { formatCurrency } from '../../utils/helpers.js';

export default function StudentsTable({ students, onView, onForm, onEdit, onDownload, onArchive }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1180px] border-collapse">
        <thead className="border-b border-line bg-canvas">
          <tr>
            <th className="th">Profile</th>
            <th className="th">First Name</th>
            <th className="th">Surname</th>
            <th className="th">Standard</th>
            <th className="th">Sem</th>
            <th className="th">Batch Name</th>
            <th className="th">Father's Contact</th>
            <th className="th">Mother's Contact</th>
            <th className="th text-right">Total Fee</th>
            <th className="th text-right">Paid Fee</th>
            <th className="th text-right">Remaining</th>
            <th className="th">Fee Status</th>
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


