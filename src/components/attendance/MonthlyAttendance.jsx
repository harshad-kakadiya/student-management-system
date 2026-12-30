import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarX, ChevronRight, Search, SearchX } from 'lucide-react';
import attendanceService from '../../services/attendanceService.js';
import useFetch from '../../hooks/useFetch.js';
import { useStandards } from '../../context/StandardsContext.jsx';
import Pagination from '../common/Pagination.jsx';
import { Avatar } from '../common/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../common/States.jsx';
import { formatStandard } from '../../utils/helpers.js';
import { batchLabel, formatDay, formatMonth, groupLabel, monthlyPath, sheetPath, studentName } from '../../utils/attendance.js';
import { PercentBar, PeriodPicker, StatStrip } from './AttendanceParts.jsx';
import StudentAttendanceModal from './StudentAttendanceModal.jsx';

export default function MonthlyAttendance({ month, standard, batch, onFilter }) {
  const { standards, compareStandards } = useStandards();
  const { data, loading, error, reload } = useFetch(
    () => attendanceService.monthly({ month, standard, batch }),
    [month, standard, batch],
  );
  const [view, setView] = useState('students');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [selected, setSelected] = useState(null);

  useEffect(() => setPage(1), [month, standard, batch, search, limit, view]);

  const standardOptions = useMemo(() => {
    const set = new Set([...standards, ...(data?.groups || []).map((g) => g.standard)]);
    if (standard) set.add(standard);
    return [...set].sort(compareStandards);
  }, [standards, data, standard, compareStandards]);
  const hasNoBatch = batch === 'none' || (data?.groups || []).some((g) => g.batch === 'none');

  const students = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.students || []).filter(
      (s) => !q || studentName(s).toLowerCase().includes(q) || `${s.firstName} ${s.surname}`.toLowerCase().includes(q),
    );
  }, [data, search]);

  const rows = view === 'students' ? students : data?.sessions || [];
  const totalPages = Math.max(1, Math.ceil(rows.length / limit));
  const current = Math.min(page, totalPages);
  const visible = rows.slice((current - 1) * limit, current * limit);
  const shownMonth = month || data?.month || '';
  const summary = data?.summary;
  const back = monthlyPath({ month: shownMonth, standard, batch });

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <PeriodPicker
          type="month"
          value={shownMonth}
          max={data?.today?.slice(0, 7)}
          onChange={(m) => onFilter({ month: m })}
        />
        <select
          className="input w-full sm:w-44"
          aria-label="Standard"
          value={standard}
          onChange={(e) => onFilter({ standard: e.target.value })}
        >
          <option value="">All standards</option>
          {standardOptions.map((s) => (
            <option key={s} value={s}>
              {formatStandard(s)}
            </option>
          ))}
        </select>
        <select
          className="input w-full sm:w-40"
          aria-label="Batch"
          value={batch}
          onChange={(e) => onFilter({ batch: e.target.value })}
        >
          <option value="">All batches</option>
          <option value="A">Batch A</option>
          <option value="B">Batch B</option>
          {hasNoBatch && <option value="none">{batchLabel('none')}</option>}
        </select>
      </div>

      {error ? (
        <div className="card">
          <ErrorState message={error} onRetry={reload} />
        </div>
      ) : !data ? (
        <LoadingState label="Loading records…" />
      ) : (
        <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
          <StatStrip
            items={[
              { label: 'Days taken', value: summary.days, hint: formatMonth(data.month) },
              { label: 'Students', value: summary.students },
              { label: 'Total absences', value: summary.absent, tone: 'rose' },
              { label: 'Attendance', value: summary.total ? `${summary.percentage}%` : '—', tone: 'green' },
            ]}
          />

          <div className="card overflow-hidden">
            {!data.sessions.length ? (
              <EmptyState
                icon={CalendarX}
                title={`No attendance in ${formatMonth(data.month)}`}
                description="Submitted attendance for this month will appear here."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
                  <div className="flex rounded-lg border border-line bg-canvas p-0.5" role="group" aria-label="View">
                    {[
                      ['students', 'By student'],
                      ['days', 'By day'],
                    ].map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={view === key}
                        onClick={() => setView(key)}
                        className={`rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                          view === key ? 'bg-navy text-white' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {view === 'students' && (
                    <div className="relative min-w-[12rem] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="search"
                        className="input pl-9"
                        placeholder="Search student…"
                        aria-label="Search student"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {!rows.length ? (
                  <EmptyState icon={SearchX} title="No students match your search" />
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      {view === 'students' ? (
                        <table className="w-full min-w-[860px] border-collapse">
                          <thead className="border-b border-line bg-canvas">
                            <tr>
                              <th className="th">Student</th>
                              <th className="th">Std · Batch</th>
                              <th className="th text-right">Days</th>
                              <th className="th text-right">Present</th>
                              <th className="th text-right">Absent</th>
                              <th className="th">Attendance</th>
                              <th className="th">Absent dates</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {visible.map((s) => (
                              <tr key={s.studentId} className="cursor-pointer transition hover:bg-canvas/80" onClick={() => setSelected(s)}>
                                <td className="td">
                                  <div className="flex items-center gap-3">
                                    <Avatar src={s.profileImage} first={s.firstName} last={s.surname} />
                                    <button type="button" className="text-left font-semibold text-ink hover:text-gold-dark">
                                      {studentName(s)}
                                    </button>
                                    {s.isFormer && <span className="badge bg-slate-100 text-slate-600">Left</span>}
                                  </div>
                                </td>
                                <td className="td whitespace-nowrap">{groupLabel(s.standard, s.batch)}</td>
                                <td className="td text-right tabular-nums">{s.total}</td>
                                <td className="td text-right font-semibold tabular-nums text-emerald-700">{s.present}</td>
                                <td className="td text-right font-semibold tabular-nums text-rose-600">{s.absent}</td>
                                <td className="td">
                                  <PercentBar value={s.percentage} />
                                </td>
                                <td className="td">
                                  {s.absentDates.length ? (
                                    <div className="flex flex-wrap gap-1">
                                      {s.absentDates.slice(0, 6).map((d) => (
                                        <span key={d} title={formatDay(d)} className="rounded-md bg-rose-50 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-rose-700">
                                          {Number(d.slice(8))}
                                        </span>
                                      ))}
                                      {s.absentDates.length > 6 && (
                                        <span className="px-1 py-0.5 text-xs font-semibold text-ink-muted">+{s.absentDates.length - 6}</span>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-ink-muted">—</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <table className="w-full min-w-[760px] border-collapse">
                          <thead className="border-b border-line bg-canvas">
                            <tr>
                              <th className="th">Date</th>
                              <th className="th">Std · Batch</th>
                              <th className="th text-right">Students</th>
                              <th className="th text-right">Present</th>
                              <th className="th text-right">Absent</th>
                              <th className="th">Attendance</th>
                              <th className="th">Taken by</th>
                              <th className="th" />
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-line">
                            {visible.map((r) => (
                              <tr key={r.id} className="transition hover:bg-canvas/80">
                                <td className="td whitespace-nowrap font-semibold">
                                  <Link to={sheetPath(r)} state={{ from: back }} className="hover:text-gold-dark">
                                    {formatDay(r.date)}
                                  </Link>
                                </td>
                                <td className="td whitespace-nowrap">{groupLabel(r.standard, r.batch)}</td>
                                <td className="td text-right tabular-nums">{r.total}</td>
                                <td className="td text-right font-semibold tabular-nums text-emerald-700">{r.present}</td>
                                <td className="td text-right font-semibold tabular-nums text-rose-600">{r.absent}</td>
                                <td className="td">
                                  <PercentBar value={r.percentage} />
                                </td>
                                <td className="td whitespace-nowrap text-ink-muted">
                                  {r.submittedBy?.name || '—'}
                                  {r.lastEditedAt && <span className="ml-2 badge bg-slate-100 text-slate-600">Edited</span>}
                                </td>
                                <td className="td text-right">
                                  <Link to={sheetPath(r)} state={{ from: back }} className="icon-btn" aria-label={`Open ${groupLabel(r.standard, r.batch)} on ${formatDay(r.date)}`}>
                                    <ChevronRight className="h-4 w-4" />
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                    <Pagination
                      page={current}
                      totalPages={totalPages}
                      total={rows.length}
                      limit={limit}
                      onChange={setPage}
                      onLimitChange={setLimit}
                    />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {selected && data && (
        <StudentAttendanceModal
          student={selected}
          month={data.month}
          standard={standard}
          batch={batch}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
