import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, CalendarX, Check, CheckCheck, Info, Pencil, Plus, Search, SearchX, Users, X } from 'lucide-react';
import attendanceService from '../services/attendanceService.js';
import useFetch from '../hooks/useFetch.js';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard.js';
import { useConfirm } from '../context/ConfirmContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import { Avatar } from '../components/common/Badges.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../components/common/States.jsx';
import { FilterTabs, PeriodPicker, StatStrip, StatusBadge, TakenBadge } from '../components/attendance/AttendanceParts.jsx';
import { formatDate, getErrorMessage } from '../utils/helpers.js';
import { formatDay, groupLabel, isDate, monthlyPath, sheetPath, studentName } from '../utils/attendance.js';

const marksOf = (students) => Object.fromEntries(students.map((s) => [s.studentId, s.status]));
const who = (a) => a?.name || a?.email || 'Admin';
const longDay = (d) => formatDay(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function Toggle({ name, value, onChange, disabled }) {
  const base = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/50 sm:px-3.5 sm:text-sm';
  return (
    <div role="group" aria-label={`Attendance for ${name}`} className="flex shrink-0 rounded-lg border border-line bg-canvas p-0.5">
      <button
        type="button"
        aria-pressed={value === 'Present'}
        disabled={disabled}
        onClick={() => onChange('Present')}
        className={`${base} ${value === 'Present' ? 'bg-emerald-600 text-white shadow-sm' : 'text-ink-muted hover:text-emerald-700'}`}
      >
        <Check className="hidden h-4 w-4 sm:block" /> Present
      </button>
      <button
        type="button"
        aria-pressed={value === 'Absent'}
        disabled={disabled}
        onClick={() => onChange('Absent')}
        className={`${base} ${value === 'Absent' ? 'bg-rose-600 text-white shadow-sm' : 'text-ink-muted hover:text-rose-600'}`}
      >
        <X className="hidden h-4 w-4 sm:block" /> Absent
      </button>
    </div>
  );
}

function Sheet({ date, standard, batch, from }) {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const toast = useToast();
  const { data, setData, error, reload } = useFetch(
    () => attendanceService.sheet({ date, standard, batch }),
    [date, standard, batch],
  );
  const [marks, setMarks] = useState({});
  const [added, setAdded] = useState([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [only, setOnly] = useState('all');
  const busy = useRef(false);
  const keepMarks = useRef(null);

  useEffect(() => {
    if (!data) return;
    const next = marksOf(data.students);
    const kept = keepMarks.current;
    keepMarks.current = null;
    if (kept && !data.taken) {
      for (const id of Object.keys(next)) if (kept[id]) next[id] = kept[id];
    }
    setMarks(next);
    setAdded([]);
    setEditing(false);
  }, [data]);

  const label = groupLabel(standard, batch);
  const saved = useMemo(() => marksOf(data?.students || []), [data]);
  const rows = useMemo(() => [...(data?.students || []), ...added], [data, added]);
  const markOf = (s) => marks[s.studentId] || s.status || 'Present';

  const active = Boolean(data) && (!data.taken || editing);
  const total = rows.length;
  const present = rows.filter((s) => markOf(s) === 'Present').length;
  const absent = total - present;
  const changes = data?.taken
    ? added.length + data.students.filter((s) => markOf(s) !== saved[s.studentId]).length
    : absent;
  const dirty = active && changes > 0;
  useUnsavedChangesGuard(dirty);

  const dailyPath = data && date === data.today ? '/attendance' : `/attendance?date=${date}`;
  const backPath = from && (from.startsWith('/attendance?tab=records') || !data) ? from : dailyPath;

  const canLeave = async () =>
    !dirty ||
    confirm({
      title: 'Discard changes?',
      message: 'The attendance you marked has not been saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep editing',
      danger: true,
    });

  const go = async (path, state) => {
    if (await canLeave()) navigate(path, { state });
  };

  const setMark = (id, status) => setMarks((m) => ({ ...m, [id]: status }));
  const allPresent = () => setMarks(Object.fromEntries(rows.map((s) => [s.studentId, 'Present'])));

  const cancelEdit = async () => {
    if (!(await canLeave())) return;
    setMarks(saved);
    setAdded([]);
    setEditing(false);
  };

  const save = async () => {
    if (busy.current || !total) return;
    busy.current = true;
    try {
      const counts = `${present} present, ${absent} absent out of ${total}.`;
      const ok = await confirm(
        data.taken
          ? { title: 'Save changes?', message: `${label} on ${formatDay(date)}: ${counts}`, confirmLabel: 'Save changes' }
          : {
              title: 'Submit attendance?',
              message: `${label} on ${formatDay(date)}: ${counts} You can edit it later.`,
              confirmLabel: 'Submit',
            },
      );
      if (!ok) return;
      setSaving(true);
      const entries = rows.map((s) => ({ studentId: s.studentId, status: markOf(s) }));
      const result = data.taken
        ? await attendanceService.update(data.sheet.id, { revision: data.revision, entries })
        : await attendanceService.submit({ date, standard, batch, entries });
      setData(result);
      setOnly('all');
      toast.success(data.taken ? 'Attendance updated' : 'Attendance submitted');
      navigate(dailyPath, { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err));
      const status = err?.response?.status;
      if (status === 409 || status === 404 || (status === 400 && !data.taken)) {
        keepMarks.current = data.taken ? null : marks;
        await reload();
      }
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const backButton = (
    <button type="button" className="btn-ghost btn-sm -ml-3 mb-2" onClick={() => go(backPath)}>
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  );

  if (error || !data) {
    return (
      <Page>
        {backButton}
        {error ? (
          <div className="card">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : (
          <LoadingState label="Loading students…" />
        )}
      </Page>
    );
  }

  const q = search.trim().toLowerCase();
  const visible = rows
    .map((s, i) => ({ s, n: i + 1, mark: markOf(s) }))
    .filter(
      ({ s, mark }) =>
        (only === 'all' || mark === only) &&
        (!q || studentName(s).toLowerCase().includes(q) || `${s.firstName} ${s.surname}`.toLowerCase().includes(q)),
    );
  const addable = data.addable.filter((a) => !added.some((s) => s.studentId === a.studentId));
  const { sheet } = data;

  return (
    <Page>
      {backButton}
      <PageHeader
        title={label}
        badge={
          total > 0 && (
            <>
              <TakenBadge taken={data.taken} />
              {editing && <span className="badge bg-navy-50 text-navy-700 ring-1 ring-navy-100">Editing</span>}
            </>
          )
        }
        subtitle={longDay(date)}
        actions={
          <>
            <PeriodPicker
              value={date}
              max={data.today}
              disabled={saving}
              onChange={(d) => go(sheetPath({ date: d, standard, batch }), from ? { from } : undefined)}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() => go(monthlyPath({ month: date.slice(0, 7), standard, batch }))}
            >
              <BarChart3 className="h-4 w-4" /> Monthly
            </button>
            {data.taken && !editing && (
              <button type="button" className="btn-primary" onClick={() => setEditing(true)}>
                <Pencil className="h-4 w-4" /> Edit
              </button>
            )}
          </>
        }
      />

      {data.elsewhere.length > 0 && (
        <div className="mb-5 flex gap-3 rounded-xl border border-line bg-navy-50 px-4 py-3 text-sm text-ink">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
          <p>
            Already marked in another batch on this date:{' '}
            {data.elsewhere.map((s, i) => (
              <span key={s.studentId}>
                {i > 0 && ', '}
                {studentName(s)} (
                <Link className="font-semibold underline" to={sheetPath({ ...s, date })}>
                  {groupLabel(s.standard, s.batch)}
                </Link>
                )
              </span>
            ))}
          </p>
        </div>
      )}

      {!total ? (
        <div className="card">
          <EmptyState icon={Users} title="No students to mark" description={`There are no students left to mark in ${label} on this date.`} />
        </div>
      ) : (
        <>
          <StatStrip
            items={[
              { label: 'Students', value: total },
              { label: 'Present', value: present, tone: 'green' },
              { label: 'Absent', value: absent, tone: 'rose' },
              { label: 'Attendance', value: `${Math.round((present / total) * 1000) / 10}%` },
            ]}
          />

          {addable.length > 0 && (
            <div className="mb-5 rounded-xl border border-gold-line bg-gold-soft px-4 py-3 text-sm text-ink">
              <p className="font-semibold">
                {addable.length} {addable.length === 1 ? 'student is' : 'students are'} not in this attendance yet
                {!editing && '. Use Edit to add.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {addable.map((s) =>
                  editing ? (
                    <button
                      key={s.studentId}
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={saving}
                      onClick={() => {
                        setAdded((list) => [...list, { ...s, status: 'Present', isNew: true }]);
                        setMark(s.studentId, 'Present');
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> {studentName(s)}
                    </button>
                  ) : (
                    <span key={s.studentId} className="badge bg-white text-ink ring-1 ring-gold-line">
                      {studentName(s)}
                    </span>
                  ),
                )}
              </div>
            </div>
          )}

          <div className="card">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <div className="relative min-w-[11rem] flex-1">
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
              <FilterTabs
                label="Filter students"
                className="w-full sm:w-auto"
                value={only}
                onChange={setOnly}
                options={[
                  { value: 'all', label: 'All', count: total },
                  { value: 'Present', label: 'Present', count: present },
                  { value: 'Absent', label: 'Absent', count: absent },
                ]}
              />
              {active && (
                <button type="button" className="btn-secondary" disabled={saving || !absent} onClick={allPresent}>
                  <CheckCheck className="h-4 w-4" /> All present
                </button>
              )}
            </div>

            {visible.length === 0 ? (
              <EmptyState icon={SearchX} title="No students match" />
            ) : (
              <ul className="divide-y divide-line">
                {visible.map(({ s, n, mark }) => {
                  const name = studentName(s);
                  const changed = editing && !s.isNew && mark !== saved[s.studentId];
                  return (
                    <li
                      key={s.studentId}
                      className={`flex items-center gap-2.5 px-3 py-2.5 transition-colors sm:gap-4 sm:px-4 ${mark === 'Absent' ? 'bg-rose-50/60' : ''}`}
                    >
                      <span className="w-6 shrink-0 text-right text-xs font-semibold tabular-nums text-ink-muted">{n}</span>
                      <span className="hidden sm:block">
                        <Avatar src={s.profileImage} first={s.firstName} last={s.surname} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-semibold text-ink">{name}</p>
                        {(s.isFormer || s.isNew || changed) && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {s.isFormer && <span className="badge bg-slate-100 text-slate-600">Left</span>}
                            {s.isNew && (
                              <button
                                type="button"
                                disabled={saving}
                                className="badge bg-navy-50 text-navy-700"
                                onClick={() => setAdded((list) => list.filter((x) => x.studentId !== s.studentId))}
                              >
                                New <X className="h-3 w-3" /> Remove
                              </button>
                            )}
                            {changed && <span className="badge bg-gold-soft text-gold-dark">Was {saved[s.studentId]}</span>}
                          </div>
                        )}
                      </div>
                      {active ? (
                        <Toggle name={name} value={mark} disabled={saving} onChange={(v) => setMark(s.studentId, v)} />
                      ) : (
                        <StatusBadge status={mark} />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {active ? (
              <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-line bg-white px-4 py-3 shadow-[0_-6px_16px_rgba(11,31,58,0.06)]">
                <p className="text-sm font-semibold tabular-nums">
                  <span className="text-emerald-700">{present} present</span>
                  <span className="mx-2 text-ink-soft">·</span>
                  <span className="text-rose-600">{absent} absent</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {editing && (
                    <button type="button" className="btn-secondary" disabled={saving} onClick={cancelEdit}>
                      Cancel
                    </button>
                  )}
                  <button type="button" className="btn-primary" disabled={saving || (editing && !changes)} onClick={save}>
                    {saving ? <Spinner className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                    {editing ? 'Save changes' : 'Submit attendance'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1 rounded-b-2xl border-t border-line bg-canvas px-4 py-3 text-xs text-ink-muted">
                <p>
                  Submitted by <span className="font-semibold text-ink">{who(sheet.submittedBy)}</span> on {formatDate(sheet.submittedAt, true)}
                </p>
                {sheet.lastEditedAt && (
                  <p>
                    Last edited by <span className="font-semibold text-ink">{who(sheet.lastEditedBy)}</span> on {formatDate(sheet.lastEditedAt, true)}
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </Page>
  );
}

export default function AttendanceSheet() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const date = params.get('date') || '';
  const standard = params.get('standard') || '';
  const batch = params.get('batch') || '';

  if (!isDate(date) || !standard || !['A', 'B', 'none'].includes(batch)) {
    return (
      <Page>
        <div className="card">
          <EmptyState
            icon={CalendarX}
            title="Choose a batch first"
            action={
              <Link to="/attendance" className="btn-primary btn-sm">
                Go to Attendance
              </Link>
            }
          />
        </div>
      </Page>
    );
  }

  return <Sheet key={`${date}|${standard}|${batch}`} date={date} standard={standard} batch={batch} from={state?.from} />;
}
