import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Download, Eye, Pencil, Save, UserRound } from 'lucide-react';
import studentService from '../services/studentService.js';
import paymentService from '../services/paymentService.js';
import settingsService from '../services/settingsService.js';
import useFetch from '../hooks/useFetch.js';
import { useToast } from '../context/ToastContext.jsx';
import { useConfirm } from '../context/ConfirmContext.jsx';
import useUnsavedChangesGuard from '../hooks/useUnsavedChangesGuard.js';
import StudentFormFields from '../components/students/StudentFormFields.jsx';
import FormPreviewPane from '../components/students/FormPreviewPane.jsx';
import { ErrorState, LoadingState, Spinner } from '../components/common/States.jsx';
import { admissionFromStudent, buildStudentPayload, createEmptyForm, studentFormSchema, toAmount } from '../utils/studentForm.js';
import { downloadAdmissionFormPdf } from '../utils/admissionFormPdf.js';
import { getErrorMessage, getId } from '../utils/helpers.js';

const MODE_META = {
  create: { title: 'New admission', badge: 'Create', badgeCls: 'bg-gold-soft text-gold-dark ring-1 ring-gold-line' },
  edit: { title: 'Edit admission form', badge: 'Editing', badgeCls: 'bg-navy-50 text-navy ring-1 ring-navy/10' },
  view: { title: 'Admission form', badge: 'View only', badgeCls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200' },
};

const ADDRESS_PARTS = ['flatNo', 'streetNo', 'society', 'area', 'pincode'];
const composeAddress = (v) => ADDRESS_PARTS.map((k) => String(v[k] || '').trim()).filter(Boolean).join(', ');

/** Route entry: `mode` is create | edit | view. Loads the student for edit/view. */
export default function StudentForm({ mode = 'create' }) {
  const { id } = useParams();
  const needsStudent = mode !== 'create';
  const { data: student, loading, error, reload } = useFetch(
    () => (needsStudent ? studentService.get(id) : Promise.resolve(null)),
    [id, mode],
  );

  if (needsStudent && loading && !student) {
    return (
      <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
        <LoadingState label="Loading admission form…" />
      </div>
    );
  }
  if (needsStudent && (error || !student)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-10">
        <div className="card">
          <ErrorState message={error || 'Student not found.'} onRetry={reload} />
        </div>
        <Link to="/students" className="btn-ghost mt-4"><ArrowLeft className="h-4 w-4" /> Back to students</Link>
      </div>
    );
  }

  return <StudentWorkspace key={`${mode}-${id ?? 'new'}`} mode={mode} id={id} student={student} />;
}

function StudentWorkspace({ mode, id, student }) {
  const navigate = useNavigate();
  const toast = useToast();
  const confirmLeave = useConfirm();
  const meta = MODE_META[mode];
  const readOnly = mode === 'view';

  const initial = useMemo(() => (student ? admissionFromStudent(student) : createEmptyForm()), [student]);
  const originalPhoto = initial.photo;

  const form = useForm({
    resolver: zodResolver(studentFormSchema),
    defaultValues: initial,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });
  const { watch, setValue, handleSubmit, formState } = form;
  const { isDirty, isSubmitted, errors } = formState;
  const values = watch(); // entire FormData shape, drives live preview

  // --- fee: the fee for Std + Sem comes from Fee Master; the form only adds a discount ---
  const { data: feeMaster, error: feeMasterError } = useFetch(
    () => (readOnly ? Promise.resolve(null) : settingsService.getFeeMaster()),
    [readOnly],
  );
  const termLocked = values.termLocked === '1';
  useEffect(() => {
    if (readOnly) return;
    const termEdited = values.std !== initial.std || values.sem !== initial.sem;
    let base = '';
    if (mode === 'edit' && (termLocked || !termEdited)) {
      base = initial.baseFee; // the fee snapshot stays as it was assigned
    } else if (feeMaster) {
      const row = feeMaster.fees?.find((r) => r.standard === values.std);
      const fee = row ? (values.sem === '1' ? row.sem1 : values.sem === '2' ? row.sem2 : null) : null;
      base = fee === null || fee === undefined ? '' : String(fee);
    } else {
      return; // Fee Master still loading
    }
    const baseNum = toAmount(base);
    const total =
      baseNum === null ? 0 : Math.max(0, Math.round((baseNum - (toAmount(values.discount) ?? 0) + (toAmount(values.carriedIn) ?? 0)) * 100) / 100);
    if (values.baseFee !== base) setValue('baseFee', base, { shouldDirty: false });
    if (values.totalFee !== String(total)) setValue('totalFee', String(total), { shouldDirty: false });
  }, [readOnly, mode, termLocked, feeMaster, values.std, values.sem, values.discount, values.carriedIn, values.baseFee, values.totalFee, initial, setValue]);

  const [tab, setTab] = useState('edit'); // mobile only: edit | preview
  const [pdfBusy, setPdfBusy] = useState(false);

  const downloadFormPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await downloadAdmissionFormPdf(values, student || {});
      toast.success('Admission form PDF downloaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the admission form PDF.'));
    } finally {
      setPdfBusy(false);
    }
  };
  const [photoFile, setPhotoFile] = useState(null);
  const [clearedPhoto, setClearedPhoto] = useState(false);
  const [draftPayments, setDraftPayments] = useState([]);
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const blobRef = useRef('');

  // address is auto-composed until the user edits it by hand
  const addressManual = useRef(Boolean(initial.address) && initial.address !== composeAddress(initial));

  // --- derived-field sync: name, standard, dateOfBirth, address ---
  useEffect(() => {
    const sub = watch((v, { name }) => {
      if (name === 'firstName' || name === 'surname') {
        const full = `${v.firstName || ''} ${v.surname || ''}`.trim();
        if (v.name !== full) setValue('name', full);
      }
      if (name === 'std' && v.standard !== v.std) setValue('standard', v.std ?? '');
      if (name === 'dob' && v.dateOfBirth !== v.dob) setValue('dateOfBirth', v.dob ?? '');
      if (ADDRESS_PARTS.includes(name) && !addressManual.current) {
        const next = composeAddress(v);
        if (v.address !== next) setValue('address', next);
      }
    });
    return () => sub.unsubscribe();
  }, [watch, setValue]);

  const onAddressEdited = useCallback((e) => {
    addressManual.current = Boolean(e?.target?.value);
  }, []);

  // --- photo handling ---
  useEffect(
    () => () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    },
    [],
  );

  const pickPhoto = (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Image must be 5 MB or smaller.');
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    blobRef.current = URL.createObjectURL(file);
    setPhotoFile(file);
    setClearedPhoto(false);
    setValue('photo', blobRef.current, { shouldDirty: true });
  };

  const removePhoto = () => {
    if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    blobRef.current = '';
    setPhotoFile(null);
    setClearedPhoto(true);
    setValue('photo', '', { shouldDirty: true });
  };

  const hasUnsaved =
    !readOnly &&
    !submitting &&
    (isDirty || Boolean(photoFile) || clearedPhoto || (mode === 'create' && draftPayments.length > 0));

  // Custom reload confirm (F5 / Ctrl+R / Navigation API). No native beforeunload alert.
  useUnsavedChangesGuard(hasUnsaved);

  const leaveTo = async (to) => {
    if (hasUnsaved) {
      const ok = await confirmLeave({
        title: 'Leave without saving?',
        message: 'Changes you made may not be saved. Leave this page anyway?',
        confirmLabel: 'Leave',
        cancelLabel: 'Stay',
        danger: true,
      });
      if (!ok) return;
    }
    if (typeof to === 'number') navigate(to);
    else navigate(to);
  };

  // --- submit ---
  const onSubmit = async (data) => {
    setServerError('');
    setSubmitting(true);
    try {
      // Create with totalPaid 0, then record each draft installment as its own payment.
      const payload = buildStudentPayload(
        { ...data, initialPaid: mode === 'create' ? '0' : data.initialPaid },
        {
          mode,
          photoFile,
          removeProfileImage: clearedPhoto && !photoFile && Boolean(originalPhoto),
        },
      );
      const res = mode === 'create' ? await studentService.create(payload) : await studentService.update(id, payload);
      const savedId = getId(res?.student ?? res) ?? id;

      if (mode === 'create' && savedId && draftPayments.length) {
        for (const p of draftPayments) {
          await paymentService.add(savedId, {
            amount: p.amount,
            date: p.date,
            mode: p.mode,
            remarks: p.remarks,
          });
        }
      }

      toast.success(mode === 'create' ? 'Student admitted successfully.' : 'Changes saved.');
      navigate(savedId ? `/students/${savedId}` : '/students', { replace: true });
    } catch (e) {
      setServerError(getErrorMessage(e, 'Could not save the student.'));
      setSubmitting(false);
    }
  };

  const onInvalid = (fieldErrors) => {
    setServerError('Please fix the highlighted fields before saving.');
    setTab('edit');
    const names = Object.keys(fieldErrors || {});
    if (!names.length) return;
    // Prefer the first invalid control in form order so the user lands on the right field.
    const formEl = document.getElementById('student-form');
    const ordered = formEl
      ? [...formEl.querySelectorAll('[name]')].map((el) => el.getAttribute('name')).filter(Boolean)
      : [];
    const first = ordered.find((name) => names.includes(name)) || names[0];
    form.setFocus(first, { shouldSelect: true });
    requestAnimationFrame(() => {
      const el =
        formEl?.querySelector(`[name="${CSS.escape(first)}"]`) ||
        document.querySelector(`[name="${CSS.escape(first)}"]`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col">
      {/* Workspace header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            className="icon-btn"
            aria-label="Back"
            onClick={() => leaveTo(student ? `/students/${id}` : '/students')}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold text-ink">{meta.title}</h1>
              <span className={`badge ${meta.badgeCls}`}>{meta.badge}</span>
            </div>
            {student && <p className="truncate text-xs text-ink-muted">{student.fullName}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary" onClick={downloadFormPdf} disabled={pdfBusy || submitting}>
            {pdfBusy ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
          {readOnly ? (
            <>
              <Link to={`/students/${id}`} className="btn-secondary">
                <UserRound className="h-4 w-4" /> Profile
              </Link>
              <Link to={`/students/${id}/edit`} className="btn-primary">
                <Pencil className="h-4 w-4" /> Edit
              </Link>
            </>
          ) : (
            <>
              <button type="button" className="btn-secondary" onClick={() => leaveTo(-1)} disabled={submitting}>
                Cancel
              </button>
              <button type="submit" form="student-form" className="btn-primary" disabled={submitting}>
                {submitting ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                {mode === 'create' ? 'Create student' : 'Save changes'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mobile tab switch */}
      <div className="flex shrink-0 gap-2 border-b border-line bg-white px-4 py-2 lg:hidden" role="tablist">
        {[
          ['edit', readOnly ? 'Details' : 'Enter details', Pencil],
          ['preview', 'Live preview', Eye],
        ].map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-semibold transition ${
              tab === key ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink-muted'
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {/* Workspace: left form | right live preview */}
      <div className="grid min-h-0 flex-1 lg:grid-cols-[420px_minmax(0,1fr)]">
        <div className={`${tab === 'edit' ? 'block' : 'hidden'} min-h-0 overflow-y-auto bg-canvas-soft px-4 pb-24 pt-4 lg:block`}>
          {(serverError || (hasErrors && isSubmitted)) && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700" role="alert">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError || 'Please fix the highlighted fields before saving.'}</span>
            </div>
          )}
          <form id="student-form" onSubmit={handleSubmit(onSubmit, onInvalid)} noValidate>
            <StudentFormFields
              form={form}
              mode={mode}
              values={values}
              feeMaster={feeMaster}
              feeMasterError={feeMasterError}
              photo={values.photo}
              onPickPhoto={pickPhoto}
              onRemovePhoto={removePhoto}
              canRemovePhoto={Boolean(photoFile)}
              onAddressEdited={onAddressEdited}
              studentId={id}
              draftPayments={draftPayments}
              onDraftPaymentsChange={setDraftPayments}
            />
          </form>
        </div>

        <FormPreviewPane data={values} className={`${tab === 'preview' ? 'flex' : 'hidden'} lg:flex`} />
      </div>
    </div>
  );
}
