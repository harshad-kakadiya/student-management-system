import { useCallback } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarCheck, Users } from 'lucide-react';
import attendanceService from '../services/attendanceService.js';
import useFetch from '../hooks/useFetch.js';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { PeriodPicker, StatStrip, TakenBadge } from '../components/attendance/AttendanceParts.jsx';
import MonthlyAttendance from '../components/attendance/MonthlyAttendance.jsx';
import { formatStandard } from '../utils/helpers.js';
import { batchLabel, formatDay, groupLabel, isDate, isMonth, sheetPath } from '../utils/attendance.js';

const TABS = [
  { id: 'daily', label: 'Daily attendance', icon: CalendarCheck },
  { id: 'records', label: 'Monthly records', icon: BarChart3 },
];

function GroupCard({ group, date }) {
  const { sheet, studentCount, taken } = group;
  const location = useLocation();
  return (
    <Link
      to={sheetPath({ date, standard: group.standard, batch: group.batch })}
      state={{ from: location.pathname + location.search }}
      aria-label={`${groupLabel(group.standard, group.batch)}, ${taken ? 'Taken' : 'Pending'}`}
      className="card-lux group flex flex-col p-4 transition duration-300 hover:-translate-y-1 hover:border-gold-line hover:shadow-pop focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/40"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-display text-lg font-semibold tracking-tight text-ink">{formatStandard(group.standard)}</p>
          <p className="mt-0.5 text-sm font-medium text-ink-muted">{batchLabel(group.batch)}</p>
        </div>
        <TakenBadge taken={taken} />
      </div>

      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
        <p className="text-sm text-ink-muted">
          <span className="font-display text-2xl font-semibold tabular-nums text-ink">{studentCount}</span>
          <span className="ml-2">{studentCount === 1 ? 'student' : 'students'}</span>
        </p>
        {taken && (
          <p className="text-right text-xs font-semibold tabular-nums">
            <span className="block text-emerald-700">{sheet.present} present</span>
            <span className="block text-rose-600">{sheet.absent} absent</span>
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-line/80 pt-3 text-sm font-semibold text-navy">
        {taken ? 'View attendance' : 'Take attendance'}
        <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
      </div>
    </Link>
  );
}

function DailyAttendance({ date, onDate }) {
  const { data, loading, error, reload } = useFetch(() => attendanceService.groups(date), [date]);
  const shown = date || data?.date || '';
  const summary = data?.summary;

  if (error) {
    return (
      <div className="card">
        <ErrorState message={error} onRetry={date ? () => onDate('') : reload} />
      </div>
    );
  }
  if (!data) return <LoadingState label="Loading attendance…" />;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <PeriodPicker value={shown} max={data.today} onChange={(d) => onDate(d === data.today ? '' : d)} />
        {shown !== data.today && (
          <button type="button" className="btn-secondary" onClick={() => onDate('')}>
            Today
          </button>
        )}
        <p className="text-sm font-medium text-ink-muted">
          {formatDay(shown, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      <div className={loading ? 'pointer-events-none opacity-60 transition-opacity' : 'transition-opacity'}>
        {data.groups.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={Users}
              title="No students yet"
              description="Add students with a standard and batch to take attendance."
              action={
                <Link to="/students/new" className="btn-primary btn-sm">
                  Add Student
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <StatStrip
              items={[
                { label: 'Batches taken', value: `${summary.taken} / ${summary.groups}` },
                { label: 'Present', value: summary.present, tone: 'green' },
                { label: 'Absent', value: summary.absent, tone: 'rose' },
                { label: 'Attendance', value: summary.total ? `${summary.percentage}%` : '—' },
              ]}
            />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {data.groups.map((g) => (
                <GroupCard key={`${g.standard}|${g.batch}`} group={g} date={data.date} />
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default function Attendance() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'records' ? 'records' : 'daily';
  const date = isDate(params.get('date')) ? params.get('date') : '';
  const month = isMonth(params.get('month')) ? params.get('month') : '';
  const standard = params.get('standard') || '';
  const batch = ['A', 'B', 'none'].includes(params.get('batch')) ? params.get('batch') : '';

  const update = useCallback(
    (patch) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  return (
    <Page>
      <PageHeader title="Attendance" />

      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => update({ tab: id === 'daily' ? '' : id })}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              tab === id ? 'border-gold text-navy' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'daily' ? (
        <DailyAttendance date={date} onDate={(d) => update({ date: d })} />
      ) : (
        <MonthlyAttendance month={month} standard={standard} batch={batch} onFilter={update} />
      )}
    </Page>
  );
}
