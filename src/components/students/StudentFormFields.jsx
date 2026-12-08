import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Crop, Trash2 } from 'lucide-react';
import { TextField } from '../common/FormField.jsx';
import FeeRecordPanel from '../fees/FeeRecordPanel.jsx';
import ImageCropModal, { urlToImageFile } from '../common/ImageCropModal.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { CAPITALIZED_FIELDS, SEM_OPTIONS, SUBJECTS, capFirst, toAmount } from '../../utils/studentForm.js';
import { formatCurrency, formatStandard } from '../../utils/helpers.js';
import { wrapNoteLines } from '../../utils/notes.js';
import { useStandards } from '../../context/StandardsContext.jsx';

export function Section({ title, hint, children }) {
  return (
    <section className="sec-card">
      <header>
        <span className="sec-bar" />
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
      </header>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

const Grid2 = ({ children }) => <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
const Grid3 = ({ children }) => <div className="grid gap-3 sm:grid-cols-3">{children}</div>;

function PhotoPicker({ photo, onPick, onRemove, canRemove, disabled }) {
  const toast = useToast();
  const ref = useRef(null);
  const cropUrlRef = useRef('');
  const originalFileRef = useRef(null);
  const [cropSrc, setCropSrc] = useState('');
  const [cropName, setCropName] = useState('student-photo.jpg');
  const [editBusy, setEditBusy] = useState(false);

  useEffect(
    () => () => {
      if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
    },
    [],
  );

  const closeCrop = () => {
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
    cropUrlRef.current = '';
    setCropSrc('');
  };

  const openCropOnUpload = (file) => {
    if (!file) return;
    originalFileRef.current = file;
    if (cropUrlRef.current) URL.revokeObjectURL(cropUrlRef.current);
    const url = URL.createObjectURL(file);
    cropUrlRef.current = url;
    setCropName(file.name || 'student-photo.jpg');
    setCropSrc(url);
  };

  const openCropExisting = async () => {
    if (!photo || editBusy) return;
    setEditBusy(true);
    try {
      const file = await urlToImageFile(photo, cropName);
      openCropOnUpload(file);
    } catch (err) {
      toast.error(err?.message || 'Could not open this photo for cropping. Try uploading it again.');
    } finally {
      setEditBusy(false);
    }
  };

  const clearPhoto = () => {
    originalFileRef.current = null;
    closeCrop();
    onRemove?.();
  };

  return (
    <div>
      <span className="label">Student photo</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          disabled={disabled}
          onClick={() => {
            if (photo) openCropExisting();
            else ref.current?.click();
          }}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-canvas text-slate-400 transition hover:border-gold disabled:cursor-default disabled:hover:border-slate-300"
          aria-label={photo ? 'Edit crop photo' : 'Choose photo'}
        >
          {photo ? <img src={photo} alt="" className="h-full w-full object-cover object-top" /> : <Camera className="h-6 w-6" />}
        </button>
        {!disabled && (
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-secondary btn-sm" onClick={() => ref.current?.click()}>
                Upload photo
              </button>
              {photo ? (
                <button type="button" className="btn-secondary btn-sm inline-flex items-center gap-1.5" onClick={openCropExisting} disabled={editBusy}>
                  {editBusy ? <SpinnerMini /> : <Crop className="h-3.5 w-3.5" />}
                  Edit crop
                </button>
              ) : null}
            </div>
            {canRemove && (
              <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-red-600" onClick={clearPhoto}>
                <Trash2 className="h-3.5 w-3.5" /> Remove new photo
              </button>
            )}
            <p className="text-[11px] text-ink-muted">
              JPG or PNG, up to 5 MB. Upload or tap Edit crop to frame the photo for the form.
            </p>
          </div>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            openCropOnUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>

      <ImageCropModal
        open={Boolean(cropSrc)}
        imageSrc={cropSrc}
        fileName={cropName}
        originalFile={originalFileRef.current}
        onCancel={closeCrop}
        onConfirm={(file) => {
          closeCrop();
          originalFileRef.current = file;
          onPick(file);
        }}
      />
    </div>
  );
}

function SpinnerMini() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-navy" />;
}

function MarksTable({ title, values, onChange }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-bold text-slate-700">{title}</h3>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="pb-1.5 pr-2 text-left text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Subject</th>
            <th className="pb-1.5 pr-2 text-left text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Total marks</th>
            <th className="pb-1.5 text-left text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Marks</th>
          </tr>
        </thead>
        <tbody>
          {SUBJECTS.map((subject) => (
            <tr key={subject}>
              <td className="py-1 pr-2 text-xs font-medium text-slate-700">{subject}</td>
              <td className="py-1 pr-2">
                <input
                  className="cell-input"
                  value={values[subject].total}
                  aria-label={`${title} ${subject} total marks`}
                  onChange={(e) => onChange(subject, 'total', e.target.value)}
                />
              </td>
              <td className="py-1">
                <input
                  className="cell-input"
                  value={values[subject].marks}
                  aria-label={`${title} ${subject} marks`}
                  onChange={(e) => onChange(subject, 'marks', e.target.value)}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Left-column form. All text inputs are registered with react-hook-form;
 * marks (subject keys contain a dot, e.g. "S.S") are written as whole objects via setValue.
 */
export default function StudentFormFields({
  form,
  mode,
  values,
  feeMaster,
  feeMasterError,
  photo,
  onPickPhoto,
  onRemovePhoto,
  canRemovePhoto,
  onAddressEdited,
  studentId,
  draftPayments,
  onDraftPaymentsChange,
}) {
  const { register, setValue, formState } = form;
  const { errors } = formState;
  const readOnly = mode === 'view';
  const { standards: STD_OPTIONS } = useStandards();

  // Text fields: the first letter is capitalised automatically as the user types.
  const reg = (name, options) => {
    const field = register(name, options);
    if (!CAPITALIZED_FIELDS.includes(name)) return field;
    return {
      ...field,
      onChange: (e) => {
        const el = e.target;
        const next = capFirst(el.value);
        if (next !== el.value) {
          const { selectionStart, selectionEnd } = el;
          el.value = next;
          try {
            el.setSelectionRange(selectionStart, selectionEnd);
          } catch {
            /* ignore */
          }
        }
        return field.onChange(e);
      },
    };
  };
  const err = (name) => errors[name]?.message;

  const setMarks = (side, subject, key, value) => {
    const current = values[side];
    setValue(side, { ...current, [subject]: { ...current[subject], [key]: value } }, { shouldDirty: true });
  };

  const termLocked = values.termLocked === '1';
  const baseNum = toAmount(values.baseFee);
  const discountNum = toAmount(values.discount) ?? 0;
  const carriedNum = toAmount(values.carriedIn) ?? 0;
  const payable = Math.max(0, Math.round(((baseNum ?? 0) - discountNum + carriedNum) * 100) / 100);

  const noteOverflow = useMemo(() => wrapNoteLines(values.notes).overflow, [values.notes]);

  return (
    <fieldset disabled={readOnly} className="m-0 min-w-0 border-0 p-0">
      <Section title="Personal details" hint="Fills the first page of the admission form.">
        <Grid2>
          <TextField label="First name *" autoComplete="given-name" error={err('firstName')} {...reg('firstName')} />
          <TextField label="Surname *" autoComplete="family-name" error={err('surname')} {...reg('surname')} />
        </Grid2>
        <TextField label="Full name (auto)" readOnly tabIndex={-1} hint="Built from first name and surname." {...register('name')} />
        <Grid2>
          <TextField label="Form number" placeholder="1024" {...register('formNo')} />
          <TextField as="select" label="Gender" {...register('gender')}>
            <option value="">Select…</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
            <option value="Other">Other</option>
          </TextField>
        </Grid2>
        <PhotoPicker photo={photo} onPick={onPickPhoto} onRemove={onRemovePhoto} canRemove={canRemovePhoto} disabled={readOnly} />
        <Grid2>
          <TextField label="Father's name" {...reg('fatherName')} />
          <TextField label="Mother's name" {...reg('motherName')} />
          <TextField label="Father's mobile" inputMode="tel" maxLength={10} placeholder="10-digit number" error={err('fatherMobile')} {...register('fatherMobile')} />
          <TextField label="Mother's mobile" inputMode="tel" maxLength={10} placeholder="10-digit number" error={err('motherMobile')} {...register('motherMobile')} />
        </Grid2>
        <Grid2>
          <TextField label="Student contact number" inputMode="tel" maxLength={10} placeholder="10-digit number" error={err('contactNumber')} {...register('contactNumber')} />
          <TextField label="Occupation" {...reg('occupation')} />
        </Grid2>
      </Section>

      <Section title="Educational details">
        <Grid2>
          <TextField as="select" label="Std. *" disabled={termLocked} error={err('std')} {...register('std')}>
            <option value="">Select std</option>
            {STD_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {formatStandard(s)}
              </option>
            ))}
          </TextField>
          <TextField as="select" label="Sem. *" disabled={termLocked} error={err('sem')} {...register('sem')}>
            <option value="">Select sem</option>
            {SEM_OPTIONS.map((s) => (
              <option key={s} value={s}>Sem {s}</option>
            ))}
          </TextField>
        </Grid2>
        {termLocked && (
          <p className="-mt-1 text-xs text-ink-muted">
            Std and Sem change only through <span className="font-semibold">Move / Promote</span> on the Students page, so the fee history stays exact.
          </p>
        )}
        <TextField label="Last std. percentage" placeholder="92.5%" {...register('lastPercentage')} />
        <TextField label="School" {...reg('school')} />
        <Grid2>
          <TextField label="Date of birth" type="date" {...register('dob')} />
          <div>
            <label className="label">Board</label>
            <input className="input" list="board-options" placeholder="GSEB, CBSE…" {...reg('board')} />
            <datalist id="board-options">
              <option value="GSEB" />
              <option value="CBSE" />
              <option value="ICSE" />
              <option value="IGCSE" />
            </datalist>
          </div>
        </Grid2>
        <Grid2>
          <TextField as="select" label="Batch name *" error={err('batchName')} {...register('batchName')}>
            <option value="">Select batch</option>
            <option value="A">A</option>
            <option value="B">B</option>
          </TextField>
          <TextField label="Batch timing" placeholder="5:00 PM – 7:00 PM" {...register('batchTiming')} />
        </Grid2>
      </Section>

      <Section title="Address details">
        <Grid2>
          <TextField label="Flat no." {...reg('flatNo')} />
          <TextField label="Street no." {...reg('streetNo')} />
        </Grid2>
        <TextField label="Society" {...reg('society')} />
        <Grid2>
          <TextField label="Area" {...reg('area')} />
          <TextField label="Pincode" inputMode="numeric" maxLength={6} placeholder="380015" hint="The printed form shows the first 5 digits." error={err('pincode')} {...register('pincode')} />
        </Grid2>
        <TextField
          as="textarea"
          label="Full address"
          rows={2}
          hint="Auto-composed from the fields above; edit freely."
          {...reg('address', { onChange: onAddressEdited })}
        />
      </Section>

      <Section title="Other details">
        <TextField label="Reference" {...reg('reference')} />
        <TextField label="Joining date" type="date" {...register('joiningDate')} />
      </Section>

      <Section title="Fees" hint="The fee comes from Fee Master for the selected Std and Sem. Only a discount can be given.">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Fee (Fee Master)', baseNum === null ? '—' : formatCurrency(baseNum), 'text-ink'],
            ['Discount', formatCurrency(discountNum), 'text-amber-700'],
            ['Old pending fee', formatCurrency(carriedNum), 'text-rose-700'],
            ['Payable', baseNum === null ? '—' : formatCurrency(payable), 'text-emerald-700'],
          ].map(([label, value, cls]) => (
            <div key={label} className="rounded-xl bg-canvas p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
              <p className={`mt-1 text-sm font-bold tabular-nums ${cls}`}>{value}</p>
            </div>
          ))}
        </div>
        {feeMasterError && !readOnly && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">Could not load Fee Master: {feeMasterError}</p>
        )}
        {!readOnly && !feeMasterError && (feeMaster || mode === 'edit') && values.std && values.sem && baseNum === null && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            The fee for {formatStandard(values.std)} · Sem {values.sem} is not set. Add it in Settings → Fee Master first.
          </p>
        )}
        {!readOnly && !values.std && !values.sem && (
          <p className="text-xs text-ink-muted">Choose Std and Sem above to see the fee.</p>
        )}
        {err('baseFee') && !(values.std && values.sem) && <p className="field-error">Choose Std and Sem to get the fee.</p>}
        <Grid2>
          <TextField label="Discount (₹)" inputMode="decimal" placeholder="0" error={err('discount')} {...register('discount')} />
          <TextField label="Discount note" placeholder="e.g. Sibling discount" maxLength={300} error={err('discountNote')} {...reg('discountNote')} />
        </Grid2>
        {(carriedNum > 0) && (
          <p className="text-xs text-ink-muted">
            {formatCurrency(carriedNum)} is the unpaid fee of the last semester. It is already added to Payable.
          </p>
        )}
        {err('initialPaid') && <p className="field-error">{err('initialPaid')}</p>}
      </Section>

      <Section title="Fee record" hint="Each parent payment is a separate entry with its own date — not limited to 4 rows.">
        <FeeRecordPanel
          mode={mode}
          studentId={studentId}
          totalFee={values.totalFee}
          setValue={setValue}
          draftPayments={draftPayments}
          onDraftChange={onDraftPaymentsChange}
        />
      </Section>

      <Section title="Marks" hint="Left table is the first marks block on page 2, right table the second.">
        <MarksTable title="Left table" values={values.marksLeft} onChange={(s, k, v) => setMarks('marksLeft', s, k, v)} />
        <MarksTable title="Right table" values={values.marksRight} onChange={(s, k, v) => setMarks('marksRight', s, k, v)} />
      </Section>

      <Section title="Result">
        <Grid3>
          <TextField label="Sem-1 P.R." placeholder="88%" {...register('sem1PR')} />
          <TextField label="Sem-2 P.R." placeholder="91%" {...register('sem2PR')} />
          <TextField label="P.R." placeholder="89.5%" {...register('pr')} />
        </Grid3>
      </Section>

      <Section title="Student notes" hint="Printed on the six ruled lines of page 2. Press Enter for a new line.">
        <TextField as="textarea" label="Notes" rows={6} placeholder="Write the student's notes" {...reg('notes')} />
        {noteOverflow && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            This note is longer than the six lines on the form. Shorten it to match the page.
          </p>
        )}
      </Section>
    </fieldset>
  );
}

