import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, ClipboardList, Download, FileSpreadsheet, FileText, Plus, Search, SearchX, UserPlus, X } from 'lucide-react';
import studentService from '../services/studentService.js';
import dashboardService from '../services/dashboardService.js';
import useFetch from '../hooks/useFetch.js';
import useDebounce from '../hooks/useDebounce.js';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import Pagination, { PAGE_SIZE_OPTIONS } from '../components/common/Pagination.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import StudentsTable from '../components/students/StudentsTable.jsx';
import ArchiveStudentModal from '../components/students/ArchiveStudentModal.jsx';
import { FEE_STATUSES, formatStandard, getErrorMessage } from '../utils/helpers.js';
import { useStandards } from '../context/StandardsContext.jsx';
import { admissionFromStudent, createEmptyForm } from '../utils/studentForm.js';
import { downloadAdmissionFormPdf, downloadBlankAdmissionFormPdf } from '../utils/admissionFormPdf.js';

const StudentPdfModal = lazy(() => import('../components/students/StudentPdfModal.jsx'));
const GenerateRegisterModal = lazy(() => import('../components/students/GenerateRegisterModal.jsx'));
const StudentsListPdfModal = lazy(() => import('../components/students/StudentsListPdfModal.jsx'));
const StudentsReportModal = lazy(() => import('../components/students/StudentsReportModal.jsx'));
const MoveStudentsModal = lazy(() => import('../components/students/MoveStudentsModal.jsx'));

const DEFAULT_LIMIT = 10;

function parseLimit(value) {
  const n = Number(value);
  return PAGE_SIZE_OPTIONS.includes(n) ? n : DEFAULT_LIMIT;
}

export default function Students() {
  const navigate = useNavigate();
  const toast = useToast();
  const { compareStandards } = useStandards();
  const [params, setParams] = useSearchParams();

  const standard = params.get('standard') || '';
  const feeStatus = params.get('feeStatus') || '';
  const sem = params.get('sem') || '';
  const batchName = params.get('batchName') || '';
  const sortBy = params.get('sortBy') || '';
  const sortDir = params.get('sortDir') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const limit = parseLimit(params.get('limit'));
  const urlSearch = params.get('search') || '';

  // Search box is local state (debounced into the URL) so typing stays responsive
  const [searchInput, setSearchInput] = useState(urlSearch);
  const debouncedSearch = useDebounce(searchInput.trim(), 350);

  const updateParams = useCallback(
    (patch) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(patch).forEach(([k, v]) => {
            if (
              v === '' ||
              v === null ||
              v === undefined ||
              (k === 'page' && Number(v) <= 1) ||
              (k === 'limit' && Number(v) === DEFAULT_LIMIT)
            ) {
              next.delete(k);
            } else next.set(k, String(v));
          });
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Push debounced search into URL (resets to page 1)
  useEffect(() => {
    if (debouncedSearch !== urlSearch) updateParams({ search: debouncedSearch, page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const { data, loading, error, reload } = useFetch(
    () =>
      studentService.list({
        search: urlSearch,
        standard,
        feeStatus,
        sem,
        batchName,
        sortBy,
        sortDir: sortBy ? sortDir || 'asc' : '',
        page,
        limit,
      }),
    [urlSearch, standard, feeStatus, sem, batchName, sortBy, sortDir, page, limit],
  );

  const standardsFetch = useFetch(() => dashboardService.getStandards(), []);
  const standardOptions = useMemo(() => {
    const set = new Set((standardsFetch.data || []).map((s) => String(s.standard)));
    if (standard) set.add(standard);
    return [...set].sort(compareStandards);
  }, [standardsFetch.data, standard, compareStandards]);

  const [toArchive, setToArchive] = useState(null);
  const [pdfStudent, setPdfStudent] = useState(null);
  const [formPdfBusyId, setFormPdfBusyId] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [listPdfOpen, setListPdfOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blankFormBusy, setBlankFormBusy] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  const downloadBlankForm = async () => {
    if (blankFormBusy) return;
    setBlankFormBusy(true);
    try {
      await downloadBlankAdmissionFormPdf(createEmptyForm());
      toast.success('Blank admission form PDF downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the blank admission form.'));
    } finally {
      setBlankFormBusy(false);
    }
  };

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

  const archived = (student) => {
    toast.success(` was moved to Former Students.`);
    setToArchive(null);
    if (data?.students.length === 1 && page > 1) updateParams({ page: page - 1 });
    else reload();
    standardsFetch.reload();
  };

  const hasFilters = Boolean(urlSearch || standard || feeStatus || sem || batchName || sortBy);
  const clearFilters = () => {
    setSearchInput('');
    setParams({}, { replace: true });
  };

  const onSort = ({ sortBy: nextBy, sortDir: nextDir }) => {
    updateParams({ sortBy: nextBy, sortDir: nextBy ? nextDir || 'asc' : '', page: 1 });
  };

  const students = data?.students || [];

  return (
    <Page>
      <PageHeader
        title="Students"
        subtitle="Search, filter and manage every admission."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn-secondary" onClick={() => setMoveOpen(true)}>
              <ArrowRightLeft className="h-4 w-4" /> Move / Promote
            </button>
            <button type="button" className="btn-secondary" onClick={() => setRegisterOpen(true)}>
              <ClipboardList className="h-4 w-4" /> Generate register
            </button>
            <button type="button" className="btn-secondary" onClick={() => setListPdfOpen(true)}>
              <Download className="h-4 w-4" /> All students PDF
            </button>
            <button type="button" className="btn-secondary" onClick={() => setReportOpen(true)}>
              <FileSpreadsheet className="h-4 w-4" /> Reports
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={downloadBlankForm}
              disabled={blankFormBusy}
              title="Download blank admission form PDF"
            >
              <FileText className={`h-4 w-4 ${blankFormBusy ? 'animate-pulse opacity-50' : ''}`} />
              Blank form
            </button>
            <Link to="/students/new" className="btn-primary">
              <Plus className="h-4 w-4" /> Add Student
            </Link>
          </div>
        }
      />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              className="input pl-9"
              placeholder="Search by first name or surname…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search students"
            />
          </div>
          <select
            className="input lg:w-44"
            value={standard}
            onChange={(e) => updateParams({ standard: e.target.value, page: 1 })}
            aria-label="Filter by standard"
          >
            <option value="">All standards</option>
            {standardOptions.map((s) => (
              <option key={s} value={s}>
                {formatStandard(s)}
              </option>
            ))}
          </select>
          <select
            className="input lg:w-44"
            value={feeStatus}
            onChange={(e) => updateParams({ feeStatus: e.target.value, page: 1 })}
            aria-label="Filter by fee status"
          >
            <option value="">All fee status</option>
            {FEE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            className="input lg:w-36"
            value={sem}
            onChange={(e) => updateParams({ sem: e.target.value, page: 1 })}
            aria-label="Filter by semester"
          >
            <option value="">All sem</option>
            <option value="1">Sem 1</option>
            <option value="2">Sem 2</option>
          </select>
          <select
            className="input lg:w-36"
            value={batchName}
            onChange={(e) => updateParams({ batchName: e.target.value, page: 1 })}
            aria-label="Filter by batch"
          >
            <option value="">All batches</option>
            <option value="A">Batch A</option>
            <option value="B">Batch B</option>
          </select>
          {hasFilters && (
            <button type="button" className="btn-ghost" onClick={clearFilters}>
              <X className="h-4 w-4" /> Clear
            </button>
          )}
        </div>

        {loading && !data ? (
          <LoadingState label="Loading students…" />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : students.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="No students match your filters"
              description="Try a different search term or clear the filters."
              action={
                <button type="button" className="btn-secondary btn-sm" onClick={clearFilters}>
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={UserPlus}
              title="No students yet"
              description="Add your first student to get started."
              action={
                <Link to="/students/new" className="btn-primary btn-sm">
                  <Plus className="h-4 w-4" /> Add Student
                </Link>
              }
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <StudentsTable
              students={students}
              sortBy={sortBy}
              sortDir={sortDir || 'asc'}
              onSort={onSort}
              onView={(s) => navigate(`/students/${s.id}`)}
              onForm={(s) => navigate(`/students/${s.id}/form`)}
              onEdit={(s) => navigate(`/students/${s.id}/edit`)}
              onDownload={setPdfStudent}
              onFormPdf={downloadFormPdf}
              downloadingId={formPdfBusyId}
              onArchive={setToArchive}
            />
            <Pagination
              page={data.page}
              totalPages={data.totalPages}
              total={data.total}
              limit={limit}
              onChange={(p) => updateParams({ page: p })}
              onLimitChange={(nextLimit) => updateParams({ limit: nextLimit, page: 1 })}
            />
          </div>
        )}
      </div>

      <ArchiveStudentModal
        open={Boolean(toArchive)}
        student={toArchive}
        onClose={() => setToArchive(null)}
        onDone={archived}
      />

      <Suspense fallback={null}>
        {pdfStudent ? <StudentPdfModal open student={pdfStudent} onClose={() => setPdfStudent(null)} /> : null}
        {listPdfOpen ? <StudentsListPdfModal open onClose={() => setListPdfOpen(false)} /> : null}
        {reportOpen ? (
          <StudentsReportModal
            open
            onClose={() => setReportOpen(false)}
            filters={{ search: urlSearch, standard, feeStatus, sem, batchName, sortBy, sortDir }}
          />
        ) : null}
        {registerOpen ? <GenerateRegisterModal open onClose={() => setRegisterOpen(false)} /> : null}
        {moveOpen ? (
          <MoveStudentsModal
            open
            onClose={() => setMoveOpen(false)}
            onDone={() => {
              reload();
              standardsFetch.reload();
            }}
          />
        ) : null}
      </Suspense>
    </Page>
  );
}

