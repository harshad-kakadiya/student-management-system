import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../common/States.jsx';
import useFetch from '../../hooks/useFetch.js';
import attendanceService from '../../services/attendanceService.js';
import { formatDay, formatMonth, groupLabel, monthlyPath, sheetPath, studentName } from '../../utils/attendance.js';
import { FilterTabs, StatusBadge } from './AttendanceParts.jsx';

/** Day-by-day attendance of one student. */
export default function StudentAttendanceModal({ student, month, standard, batch, onClose }) {
  const [range, setRange] = useState('month');
  const [only, setOnly] = useState('all');
  const { data, loading, error, reload } = useFetch(
    () =>
      attendanceService.studentHistory(
        student.studentId,
        range === 'month' ? { month, standard, batch } : {},
      ),
    [student.studentId, range, month, standard, batch],
  );

  const records = (data?.records || []).filter((r) => only === 'all' || r.status === only);
  const s = data?.summary;

  return (
    <Modal open title={studentName(student)} size="md" onClose={onClose}>
      <div className="mb-4 grid gap-2">
        <FilterTabs
          label="Period"
          value={range}
          onChange={setRange}
          options={[
            { value: 'month', label: formatMonth(month) },
            { value: 'all', label: 'All time' },
          ]}
        />
        <FilterTabs
          label="Filter days"
          value={only}
          onChange={setOnly}
          options={[
            { value: 'all', label: 'All' },
            { value: 'Present', label: 'Present' },
            { value: 'Absent', label: 'Absent' },
          ]}
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || loading ? (
        <LoadingState label="Loading attendance…" />
      ) : (
        <>
          <div className="mb-4 grid grid-cols-4 gap-2 text-center">
            {[
              ['Days', s.total, 'text-ink'],
              ['Present', s.present, 'text-emerald-700'],
              ['Absent', s.absent, 'text-rose-600'],
              ['Attendance', `${s.percentage}%`, 'text-ink'],
            ].map(([label, value, tone]) => (
              <div key={label} className="rounded-xl border border-line bg-canvas px-1 py-2.5">
                <p className={`text-lg font-bold tabular-nums ${tone}`}>{value}</p>
                <p className="text-[11px] text-ink-muted">{label}</p>
              </div>
            ))}
          </div>
          {records.length === 0 ? (
            <EmptyState
              icon={CalendarX}
              className="py-8"
              title={only === 'all' ? 'No attendance records' : `No ${only.toLowerCase()} days`}
            />
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
              {records.map((r) => (
                <li key={r.date}>
                  <Link to={sheetPath(r)} state={{ from: monthlyPath({ month, standard, batch }) }} className="flex items-center justify-between gap-3 px-3.5 py-2.5 hover:bg-canvas">
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-ink">{formatDay(r.date)}</span>
                      <span className="block text-xs text-ink-muted">{groupLabel(r.standard, r.batch)}</span>
                    </span>
                    <StatusBadge status={r.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Modal>
  );
}
