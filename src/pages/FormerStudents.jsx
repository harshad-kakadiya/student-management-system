import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileDown, RotateCcw, Search, SearchX, Trash2, UserMinus } from 'lucide-react';
import studentService from '../services/studentService.js';
import useFetch from '../hooks/useFetch.js';
import useDebounce from '../hooks/useDebounce.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import Pagination, { PAGE_SIZE_OPTIONS } from '../components/common/Pagination.jsx';
import { ConfirmDialog } from '../components/common/Modal.jsx';
import { Avatar } from '../components/common/Badges.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/helpers.js';
import { admissionFromStudent } from '../utils/studentForm.js';
import { downloadAdmissionFormPdf } from '../utils/admissionFormPdf.js';

const DEFAULT_LIMIT = 10;

export default function FormerStudents() {
  const navigate = useNavigate();
  const toast = useToast();
  const [searchInput, setSearchInput] = useState('');
  const search = useDebounce(searchInput.trim(), 350);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);

  useEffect(() => setPage(1), [search, limit]);

  const { data, loading, error, reload } = useFetch(
    () => studentService.list({ status: 'left', search, page, limit }),
    [search, page, limit],
  );

  const [toRestore, setToRestore] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const students = data?.students || [];

  const [formPdfBusyId, setFormPdfBusyId] = useState('');
  const downloadFormPdf = async (student) => {
    if (!student?.id || formPdfBusyId) return;
    setFormPdfBusyId(student.id);
    try {
      const full = await studentService.get(student.id);
      await downloadAdmissionFormPdf(admissionFromStudent(full), full);
      toast.success('Admission form PDF downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the admission form PDF.'));
    } finally {
      setFormPdfBusyId('');
    }
  };

  const afterChange = async () => {
    // Step back a page if the last row of a later page was removed.
    if (students.length === 1 && page > 1) setPage(page - 1);
    else await reload();
  };

  const restore = async () => {
    if (!toRestore) return;
    setBusy(true);
    try {
      await studentService.restore(toRestore.id);
      toast.success(`${toRestore.fullName || 'Student'} was restored to Students.`);
      setToRestore(null);
      await afterChange();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not restore the student.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    setBusy(true);
    try {
      await studentService.remove(toDelete.id);
      toast.success(`${toDelete.fullName || 'Student'} was permanently deleted.`);
      setToDelete(null);
      await afterChange();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not delete the student.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <PageHeader title="Former Students" subtitle="Students who have left. Their details are kept here for your records." />

      <div className="card overflow-hidden">
        <div className="border-b border-line p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className="input pl-9"
              placeholder="Search by first name or surname…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search former students"
            />
          </div>
        </div>

        {loading && !data ? (
          <LoadingState label="Loading former students…" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : students.length === 0 ? (
          search ? (
            <EmptyState icon={SearchX} title="No former students match your search" description="Try a different name." />
          ) : (
            <EmptyState
              icon={UserMinus}
              title="No former students"
              description="Students you archive from the Students list will appear here."
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] border-collapse">
                <thead className="border-b border-line bg-canvas">
                  <tr>
                    <th className="th">Profile</th>
                    <th className="th">First Name</th>
                    <th className="th">Surname</th>
                    <th className="th">Standard</th>
                    <th className="th">Left On</th>
                    <th className="th">Reason</th>
                    <th className="th">Father's Contact</th>
                    <th className="th">Mother's Contact</th>
                    <th className="th text-right">Pending Fee</th>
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
                        <button type="button" className="font-semibold text-ink hover:text-gold-dark" onClick={() => navigate(`/students/${s.id}`)}>
                          {s.firstName || '—'}
                        </button>
                      </td>
                      <td className="td">{s.surname || '—'}</td>
                      <td className="td">{s.standard || '—'}</td>
                      <td className="td whitespace-nowrap">{s.leftAt ? formatDate(s.leftAt) : '—'}</td>
                      <td className="td max-w-[220px] truncate text-ink-muted" title={s.leftReason || ''}>
                        {s.leftReason || '—'}
                      </td>
                      <td className="td whitespace-nowrap tabular-nums">{s.fatherMobile || '—'}</td>
                      <td className="td whitespace-nowrap tabular-nums">{s.motherMobile || '—'}</td>
                      <td className="td text-right font-semibold tabular-nums">{formatCurrency(s.remainingFee)}</td>
                      <td className="td">
                        <div className="flex items-center justify-end gap-0.5">
                          <button type="button" className="icon-btn" title="View profile" aria-label={`View profile of ${s.fullName}`} onClick={() => navigate(`/students/${s.id}`)}>
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Download admission form PDF"
                            aria-label={`Download admission form PDF of ${s.fullName}`}
                            disabled={formPdfBusyId === s.id}
                            onClick={() => downloadFormPdf(s)}
                          >
                            <FileDown className={`h-4 w-4 ${formPdfBusyId === s.id ? 'animate-pulse opacity-50' : ''}`} />
                          </button>
                          <button type="button" className="icon-btn hover:text-emerald-700" title="Restore to Students" aria-label={`Restore ${s.fullName}`} onClick={() => setToRestore(s)}>
                            <RotateCcw className="h-4 w-4" />
                          </button>
                          <button type="button" className="icon-btn hover:bg-red-50 hover:text-red-600" title="Delete permanently" aria-label={`Delete ${s.fullName} permanently`} onClick={() => setToDelete(s)}>
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              limit={limit}
              onChange={setPage}
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onLimitChange={setLimit}
            />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toRestore)}
        busy={busy}
        title="Restore student?"
        message={`${toRestore?.fullName || 'This student'} will appear in the Students list, dashboard and register again.`}
        confirmLabel="Restore"
        onConfirm={restore}
        onCancel={() => setToRestore(null)}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        danger
        busy={busy}
        title="Delete permanently?"
        message={`This will permanently remove ${toDelete?.fullName || 'this student'} along with their fees and notes. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </Page>
  );
}
