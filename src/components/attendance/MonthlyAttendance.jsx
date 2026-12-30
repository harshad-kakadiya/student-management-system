import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, CalendarDays, ClipboardList, Download, Layers, Printer, Users } from 'lucide-react';
import attendanceService from '../../services/attendanceService.js';
import settingsService from '../../services/settingsService.js';
import useFetch from '../../hooks/useFetch.js';
import { useToast } from '../../context/ToastContext.jsx';
import { REGISTER_BRAND, withBranding } from '../../config/brand.js';
import RegisterHeader from '../students/RegisterHeader.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../common/States.jsx';
import { formatStandard, getErrorMessage } from '../../utils/helpers.js';
import { batchLabel, formatDay, formatMonth, monthlyPath, sheetPath, studentName } from '../../utils/attendance.js';
import {
  REGISTER_DAYS,
  absentCount,
  buildAttendanceRegisterPdf,
  presentCount,
  printPdf,
  registerBatch,
} from '../../utils/attendanceRegisterPdf.js';
import { PeriodPicker } from './AttendanceParts.jsx';

const loadBrand = () =>
  settingsService
    .getBranding()
    .then((b) => withBranding(b))
    .catch(() => REGISTER_BRAND);

function Meta({ icon: Icon, label, value }) {
  return (
    <div className="register-meta-item">
      <Icon className="register-meta-icon" aria-hidden />
      <span>
        <span className="register-meta-label">{label}:</span> {value}
      </span>
    </div>
  );
}

export default function MonthlyAttendance({ month, standard, batch, onFilter }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(
    () => attendanceService.register({ month, standard, batch }),
    [month, standard, batch],
  );
  const { data: brand, loading: brandLoading } = useFetch(loadBrand, []);
  const [busy, setBusy] = useState('');

  if (error) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data || brandLoading) return <LoadingState label="Loading register…" />;

  const shownMonth = month || data.month;
  const standards = [...new Set(data.groups.map((g) => g.standard))];
  const batches = data.groups.filter((g) => g.standard === data.standard).map((g) => g.batch);
  const taken = new Set(data.days);
  const group = { standard: data.standard, batch: data.batch };
  const dateOf = (d) => `${data.month}-${String(d).padStart(2, '0')}`;
  const pathOf = (d) => sheetPath({ date: dateOf(d), ...group });
  const state = { from: monthlyPath({ month: data.month, ...group }) };

  const exportPdf = async (kind) => {
    if (busy) return;
    setBusy(kind);
    try {
      const doc = await buildAttendanceRegisterPdf(data, brand || REGISTER_BRAND);
      if (kind === 'print') printPdf(doc);
      else doc.save(`attendance-register-${data.month}-std-${data.standard}-batch-${data.batch}.pdf`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create the register PDF.'));
    } finally {
      setBusy('');
    }
  };
  const noExport = loading || Boolean(busy) || !data.students.length;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <PeriodPicker
          type="month"
          value={shownMonth}
          max={data.today.slice(0, 7)}
          onChange={(m) => onFilter({ month: m, ...group })}
        />
        {data.standard && (
          <>
            <select
              className="input w-full sm:w-44"
              aria-label="Standard"
              value={data.standard}
              disabled={loading}
              onChange={(e) => onFilter({ month: data.month, standard: e.target.value, batch: '' })}
            >
              {standards.map((s) => (
                <option key={s} value={s}>
                  {formatStandard(s)}
                </option>
              ))}
            </select>
            <select
              className="input w-full sm:w-40"
              aria-label="Batch"
              value={data.batch}
              disabled={loading}
              onChange={(e) => onFilter({ month: data.month, standard: data.standard, batch: e.target.value })}
            >
              {batches.map((b) => (
                <option key={b} value={b}>
                  {batchLabel(b)}
                </option>
              ))}
            </select>
            <div className="flex gap-2 sm:ml-auto">
              <button type="button" className="btn-primary" disabled={noExport} onClick={() => exportPdf('print')}>
                {busy === 'print' ? <Spinner className="h-4 w-4" /> : <Printer className="h-4 w-4" />} Print
              </button>
              <button type="button" className="btn-secondary" disabled={noExport} onClick={() => exportPdf('download')}>
                {busy === 'download' ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />} Download
              </button>
            </div>
          </>
        )}
      </div>

      <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
        {!data.students.length ? (
          <div className="card">
            <EmptyState icon={ClipboardList} title="No students yet" />
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl bg-slate-200 p-3 sm:p-5">
            <div className="register-a4 register-filled mx-auto bg-white shadow-lg">
              <div className="register-print-header">
                <RegisterHeader brand={brand || REGISTER_BRAND} />
                <div className="register-meta-bar">
                  <Meta icon={CalendarDays} label="Month" value={formatMonth(data.month)} />
                  <Meta icon={BookOpen} label="Standard" value={data.standard} />
                  <Meta icon={Layers} label="Batch" value={registerBatch(data.batch)} />
                  <Meta icon={Users} label="Students" value={data.students.length} />
                </div>
              </div>
              <table className="register-table w-full table-fixed border-collapse">
                <colgroup>
                  <col className="register-col-name" />
                  <col className="register-col-batch" />
                  <col className="register-col-mobile" />
                  {REGISTER_DAYS.map((d) => (
                    <col key={d} className="register-col-day" />
                  ))}
                  <col className="register-col-day" />
                  <col className="register-col-day" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="register-th register-th-name">Student name</th>
                    <th className="register-th register-th-batch">Batch</th>
                    <th className="register-th register-th-contact">Contact</th>
                    {REGISTER_DAYS.map((d) => (
                      <th key={d} className="register-th register-th-day">
                        {taken.has(d) ? (
                          <Link
                            to={pathOf(d)}
                            state={state}
                            className="register-day-link"
                            title={`Open ${formatDay(dateOf(d))}`}
                            aria-label={`Open attendance for ${formatDay(dateOf(d))}`}
                          >
                            {d}
                          </Link>
                        ) : (
                          d
                        )}
                      </th>
                    ))}
                    <th className="register-th register-th-day register-mark-p" title="Total present days">
                      P
                    </th>
                    <th className="register-th register-th-day register-mark-a" title="Total absent days">
                      A
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.studentId}>
                      <td className="register-td register-td-name">{studentName(s)}</td>
                      <td className="register-td register-td-batch">{registerBatch(data.batch)}</td>
                      <td className="register-td register-td-contact">{s.contact || '—'}</td>
                      {REGISTER_DAYS.map((d) => {
                        const mark = s.marks[d];
                        return (
                          <td
                            key={d}
                            className={`register-td register-day-cell ${mark ? `register-mark-${mark.toLowerCase()} cursor-pointer` : ''}`}
                            title={mark ? `${formatDay(dateOf(d))}: ${mark === 'P' ? 'Present' : 'Absent'}` : undefined}
                            onClick={mark ? () => navigate(pathOf(d), { state }) : undefined}
                          >
                            {mark}
                          </td>
                        );
                      })}
                      <td className="register-td register-day-cell register-mark-p" title="Total present days">
                        {data.days.length ? presentCount(s.marks) : ''}
                      </td>
                      <td className="register-td register-day-cell register-mark-a" title="Total absent days">
                        {data.days.length ? absentCount(s.marks) : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
