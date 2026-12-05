import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FileText, Pencil, Plus, RotateCcw, UserMinus } from 'lucide-react';
import studentService from '../services/studentService.js';
import paymentService from '../services/paymentService.js';
import useFetch from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { Page } from '../components/common/PageHeader.jsx';
import { Avatar, FeeStatusBadge } from '../components/common/Badges.jsx';
import { ErrorState, LoadingState } from '../components/common/States.jsx';
import DetailGrid from '../components/students/DetailGrid.jsx';
import FeeLedger from '../components/fees/FeeLedger.jsx';
import FeeStatementActions from '../components/fees/FeeStatementActions.jsx';
import PaymentModal from '../components/fees/PaymentModal.jsx';
import NotesPanel from '../components/notes/NotesPanel.jsx';
import { admissionFromStudent } from '../utils/studentForm.js';
import { formatDate, getErrorMessage } from '../utils/helpers.js';

const TABS = [
  { key: 'personal', label: 'Personal Details' },
  { key: 'parents', label: 'Parents Details' },
  { key: 'fees', label: 'Fees' },
  { key: 'notes', label: 'Notes' },
];

export default function StudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const tab = TABS.some((t) => t.key === requested) ? requested : 'personal';
  const noteId = params.get('noteId');

  const student = useFetch(() => studentService.get(id), [id]);
  const payments = useFetch(() => paymentService.list(id), [id]);
  const [payOpen, setPayOpen] = useState(false);

  const s = student.data;
  const info = useMemo(() => (s ? admissionFromStudent(s) : null), [s]);

  const setTab = (key) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', key);
        if (key !== 'notes') next.delete('noteId');
        return next;
      },
      { replace: true },
    );

  const [restoring, setRestoring] = useState(false);
  const restore = async () => {
    setRestoring(true);
    try {
      await studentService.restore(id);
      toast.success('Student restored to Students.');
      await student.reload();
    } catch (e) {
      toast.error(getErrorMessage(e, 'Could not restore the student.'));
    } finally {
      setRestoring(false);
    }
  };

  const paymentSaved = async () => {
    setPayOpen(false);
    toast.success('Payment recorded.');
    await Promise.all([student.reload(), payments.reload()]);
  };

  if (student.loading && !s) {
    return <Page><div className="card"><LoadingState label="Loading student…" /></div></Page>;
  }
  if (student.error || !s) {
    return (
      <Page>
        <div className="card">
          <ErrorState message={student.error || 'Student not found.'} onRetry={student.reload} />
        </div>
        <Link to="/students" className="btn-ghost mt-4"><ArrowLeft className="h-4 w-4" /> Back to students</Link>
      </Page>
    );
  }

  const isLeft = s.status === 'Left';
  const address = info.address || [info.flatNo, info.streetNo, info.society, info.area, info.pincode].filter(Boolean).join(', ');

  return (
    <Page>
      <Link
        to={isLeft ? '/former-students' : '/students'}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" /> {isLeft ? 'Former Students' : 'Students'}
      </Link>

      {isLeft && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3 text-sm text-amber-900">
            <UserMinus className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">Former student.</span>{' '}
              {s.leftAt ? `Left on ${formatDate(s.leftAt)}.` : 'Left the institute.'}
              {s.leftReason ? `  Reason: ${s.leftReason}` : ''}
            </p>
          </div>
          <button type="button" className="btn-secondary btn-sm shrink-0" onClick={restore} disabled={restoring}>
            <RotateCcw className="h-3.5 w-3.5" /> Restore
          </button>
        </div>
      )}

      {/* Header */}
      <div className="card mb-6 flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar src={s.profileImage} first={s.firstName} last={s.surname} size="h-16 w-16" text="text-lg" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-ink">{s.fullName}</h1>
            <p className="mt-1 text-sm text-ink-muted">
              {[s.standard && `Standard ${s.standard}${s.sem ? ` · Sem ${s.sem}` : ''}`, s.batchName, s.batchTiming].filter(Boolean).join(' · ') || '—'}
            </p>
            <div className="mt-2"><FeeStatusBadge status={s.feeStatus} /></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => navigate(`/students/${id}/form`)}>
            <FileText className="h-4 w-4" /> View form
          </button>
          <button type="button" className="btn-primary" onClick={() => navigate(`/students/${id}/edit`)}>
            <Pencil className="h-4 w-4" /> Edit form
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 overflow-x-auto overflow-y-hidden border-b border-line" role="tablist">
        <div className="flex min-w-max gap-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={`relative px-4 py-3 text-sm font-semibold transition ${
                tab === t.key ? 'text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
              {tab === t.key && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-gold" />}
            </button>
          ))}
        </div>
      </div>

      {tab === 'personal' && (
        <DetailGrid
          title="Personal details"
          items={[
            ['First name', s.firstName],
            ['Surname', s.surname],
            ['Gender', info.gender],
            ['Date of birth', info.dob ? formatDate(info.dob) : ''],
            ['Contact number', info.contactNumber],
            ['Standard', s.standard],
            ['Semester', info.sem],
            ['Last std. percentage', info.lastPercentage],
            ['School', info.school],
            ['Board', info.board],
            ['Batch name', s.batchName],
            ['Batch timing', s.batchTiming],
            ['Joining date', info.joiningDate ? formatDate(info.joiningDate) : ''],
            ['Reference', info.reference],
            ['Form no.', info.formNo],
            ['Address', address],
          ]}
        />
      )}

      {tab === 'parents' && (
        <DetailGrid
          title="Parents details"
          items={[
            ["Father's name", info.fatherName],
            ["Father's mobile", info.fatherMobile],
            ["Mother's name", info.motherName],
            ["Mother's mobile", info.motherMobile],
            ['Occupation', info.occupation],
          ]}
        />
      )}

      {tab === 'fees' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-ink">Fees & payments</h3>
            <div className="flex flex-wrap items-center gap-2">
              <FeeStatementActions
                student={s}
                payments={payments.data}
                disabled={payments.loading || !!payments.error || !payments.data}
              />
              <button type="button" className="btn-gold" onClick={() => setPayOpen(true)}>
                <Plus className="h-4 w-4" /> Add payment
              </button>
            </div>
          </div>
          <FeeLedger student={s} payments={payments.data} loading={payments.loading} error={payments.error} onRetry={payments.reload} />
        </div>
      )}

      {tab === 'notes' && <NotesPanel studentId={id} highlightId={noteId} />}

      <PaymentModal open={payOpen} studentId={id} remaining={s.remainingFee} onClose={() => setPayOpen(false)} onSaved={paymentSaved} />
    </Page>
  );
}

