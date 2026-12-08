import { z } from 'zod';
import { assetUrl, toDateInput } from './helpers.js';

/* ------------------------------------------------------------------ *
 * Admission form shape (mirrors existing app's FormData) + MVP extras
 * ------------------------------------------------------------------ */

export const SUBJECTS = ['Maths', 'Science', 'English', 'S.S', 'Gujarati', 'Hindi'];
/** Academic order: Junior KG → Senior KG → Std 1–8 */
export const STD_OPTIONS = ['JKG', 'SKG', '1', '2', '3', '4', '5', '6', '7', '8'];
export const SEM_OPTIONS = ['1', '2'];

const emptyMarks = () =>
  Object.fromEntries(SUBJECTS.map((s) => [s, { total: '', marks: '' }]));

const emptyFee = () => ({ sem: '', fees: '', paid: '', pending: '', signDate: '' });

export function createEmptyForm() {
  return {
    formNo: '',
    photo: '',
    name: '',
    fatherName: '',
    motherName: '',
    fatherMobile: '',
    motherMobile: '',
    occupation: '',
    signature: '',
    signatureText: '',
    std: '',
    sem: '',
    lastPercentage: '',
    school: '',
    dob: '',
    board: '',
    flatNo: '',
    streetNo: '',
    pincode: '',
    society: '',
    area: '',
    reference: '',
    joiningDate: '',
    fees: [emptyFee(), emptyFee(), emptyFee(), emptyFee()],
    branchHead: '',
    parentsHead: '',
    marksLeft: emptyMarks(),
    marksRight: emptyMarks(),
    sem1PR: '',
    sem2PR: '',
    pr: '',
    notes: '',
    resultName: '',
    resultClass: '',
    division: '',
    principalSign: '',
    principalSignText: '',

    // MVP extras (same state object)
    firstName: '',
    surname: '',
    gender: '',
    contactNumber: '',
    address: '',
    batchName: '',
    batchTiming: '',
    totalFee: '', // derived: fee master fee - discount + carried forward
    initialPaid: '',
    // Fee term (fee master fee is a locked snapshot; only the discount is editable)
    baseFee: '',
    discount: '',
    discountNote: '',
    carriedIn: '0',
    academicYear: '',
    termLocked: '',
    // Derived aliases kept in sync: std -> standard, dob -> dateOfBirth
    standard: '',
    dateOfBirth: '',
  };
}

export function splitDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return ['', '', ''];
  const [year, month, day] = iso.split('-');
  return [day, month, year];
}

export function toAmount(value) {
  const cleaned = String(value ?? '').replace(/,/g, '').replace(/[^\d.]/g, '');
  if (!cleaned) return null;
  const amount = Number(cleaned);
  return Number.isFinite(amount) ? amount : null;
}

export function formatAmount(amount) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

/** Number of ruled note lines that fit on the printed form. */
export const NOTE_MAX_LINES = 6;

/* ------------------------------------------------------------------ *
 * API record -> form state
 * ------------------------------------------------------------------ */

function parseMaybeJson(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

export function admissionFromStudent(student = {}) {
  const base = createEmptyForm();
  // Backend stores admission fields flat on the student (plus optional nested formData).
  const nested = parseMaybeJson(student.formData ?? student.admissionForm ?? student.admission);
  const src = { ...nested, ...student };

  const out = { ...base };

  Object.keys(base).forEach((key) => {
    if (['fees', 'marksLeft', 'marksRight', 'notes', 'photo', 'initialPaid'].includes(key)) return;
    if (src[key] !== undefined && src[key] !== null && typeof src[key] !== 'object') {
      out[key] = String(src[key]);
    }
  });

  out.fees = base.fees.map((row, i) => ({ ...row, ...((src.fees || nested.fees)?.[i] || {}) }));
  const left = src.marksLeft || nested.marksLeft || {};
  const right = src.marksRight || nested.marksRight || {};
  out.marksLeft = Object.fromEntries(SUBJECTS.map((s) => [s, { ...base.marksLeft[s], ...(left[s] || {}) }]));
  out.marksRight = Object.fromEntries(SUBJECTS.map((s) => [s, { ...base.marksRight[s], ...(right[s] || {}) }]));

  // Page-2 handwritten notes live as `formNotes` in the API.
  out.notes = String(src.formNotes ?? nested.notes ?? src.notes ?? '');

  out.firstName = String(student.firstName ?? nested.firstName ?? '');
  out.surname = String(student.surname ?? nested.surname ?? '');
  if (!out.firstName && !out.surname && src.name) {
    const [first, ...rest] = String(src.name).trim().split(/\s+/);
    out.firstName = first || '';
    out.surname = rest.join(' ');
  }
  out.name = `${out.firstName} ${out.surname}`.trim();
  out.std = String(student.standard ?? src.std ?? '');
  out.standard = out.std;
  out.dob = toDateInput(student.dateOfBirth || src.dob || '');
  out.dateOfBirth = out.dob;
  out.joiningDate = toDateInput(out.joiningDate || src.joiningDate || '');
  out.totalFee =
    student.totalFee !== undefined && student.totalFee !== null ? String(student.totalFee) : String(out.totalFee || '');
  out.initialPaid = '';
  out.discount = student.discount ? String(student.discount) : '';
  out.carriedIn = String(student.carriedIn ?? 0);
  out.baseFee = student.baseFee !== undefined && student.baseFee !== null ? String(student.baseFee) : '';
  // Once fees were paid or a semester finished, Std/Sem only change through Move / Promote.
  out.termLocked = (student.terms?.length > 0 || Number(student.totalPaid) > 0) ? '1' : '';
  out.gender = String(student.gender ?? out.gender ?? '');
  out.contactNumber = String(student.contactNumber ?? out.contactNumber ?? '');
  {
    const raw = String(student.batchName ?? out.batchName ?? '').trim();
    out.batchName = raw === 'A' || raw === 'B' ? raw : '';
  }
  out.batchTiming = String(student.batchTiming ?? out.batchTiming ?? '');
  out.address = String(student.address ?? out.address ?? '');
  out.fatherName = String(student.fatherName ?? out.fatherName ?? '');
  out.fatherMobile = String(student.fatherMobile ?? out.fatherMobile ?? '');
  out.motherName = String(student.motherName ?? out.motherName ?? '');
  out.motherMobile = String(student.motherMobile ?? out.motherMobile ?? '');

  out.photo = assetUrl(student.profileImage || '');
  return out;
}

/* ------------------------------------------------------------------ *
 * Validation
 * ------------------------------------------------------------------ */

const tenDigits = z.string().regex(/^(\d{10})?$/, 'Enter a 10-digit number');
const money = (label) =>
  z
    .string()
    .refine((v) => v === '' || (toAmount(v) !== null && toAmount(v) >= 0), `${label} must be a valid amount`);

export const studentFormSchema = z
  .looseObject({
    firstName: z.string().trim().min(1, 'First name is required'),
    surname: z.string().trim().min(1, 'Surname is required'),
    gender: z.string().optional(),
    contactNumber: tenDigits,
    fatherMobile: tenDigits,
    motherMobile: tenDigits,
    std: z.enum(STD_OPTIONS, { message: 'Select a standard (JKG, SKG, or 1 to 8)' }),
    sem: z.enum(SEM_OPTIONS, { message: 'Select a semester' }),
    pincode: z.string().regex(/^(\d{5,6})?$/, 'Enter a valid pincode'),
    batchName: z.enum(['', 'A', 'B']).optional(),
    batchTiming: z.string().optional(),
    baseFee: z.string().optional(),
    totalFee: z.string().optional(),
    discount: money('Discount'),
    discountNote: z.string().max(300, 'Keep the note under 300 characters').optional(),
    initialPaid: money('Initial paid'),
  })
  .superRefine((v, ctx) => {
    const base = toAmount(v.baseFee);
    if (base === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['baseFee'],
        message: 'The fee for this Std and Sem is not set. Add it in Settings → Fee Master.',
      });
    }
    const discount = toAmount(v.discount) ?? 0;
    const carried = toAmount(v.carriedIn) ?? 0;
    if (base !== null && discount > base + carried) {
      ctx.addIssue({ code: 'custom', path: ['discount'], message: 'Discount cannot be more than the fee' });
    }
    const total = toAmount(v.totalFee) ?? 0;
    const paid = toAmount(v.initialPaid);
    if (paid !== null && paid > total) {
      ctx.addIssue({ code: 'custom', path: ['initialPaid'], message: 'Cannot exceed the fee payable' });
    }
  });

/* ------------------------------------------------------------------ *
 * Form state -> multipart payload (flat fields matching backend schema)
 * ------------------------------------------------------------------ */

/** Free-text fields whose first letter is always capitalised (names, school, address…). */
export const CAPITALIZED_FIELDS = [
  'firstName',
  'surname',
  'fatherName',
  'motherName',
  'occupation',
  'school',
  'board',
  'flatNo',
  'streetNo',
  'society',
  'area',
  'reference',
  'address',
  'notes',
  'discountNote',
];

/** Upper-cases the first letter of a string (ignores leading spaces); the rest is left as typed. */
export function capFirst(value) {
  const s = String(value ?? '');
  const i = s.search(/\S/);
  if (i === -1) return s;
  return s.slice(0, i) + s.charAt(i).toUpperCase() + s.slice(i + 1);
}

const SCALAR_FIELDS = [
  'formNo',
  'occupation',
  'signature',
  'signatureText',
  'lastPercentage',
  'school',
  'board',
  'flatNo',
  'streetNo',
  'pincode',
  'society',
  'area',
  'reference',
  'joiningDate',
  'branchHead',
  'parentsHead',
  'sem1PR',
  'sem2PR',
  'pr',
  'resultName',
  'resultClass',
  'division',
  'principalSign',
  'principalSignText',
  'fatherName',
  'fatherMobile',
  'motherName',
  'motherMobile',
];

export function buildStudentPayload(values, { mode, photoFile, removeProfileImage = false }) {
  const fd = new FormData();
  const put = (k, v) => {
    if (v === undefined || v === null) return;
    fd.append(k, String(v));
  };

  put('firstName', capFirst(values.firstName.trim()));
  put('surname', capFirst(values.surname.trim()));
  put('gender', values.gender || undefined);
  put('contactNumber', values.contactNumber || '');
  put('address', capFirst(values.address || ''));
  put('standard', values.std);
  put('dateOfBirth', values.dob || undefined);
  put('batchName', values.batchName || '');
  put('batchTiming', values.batchTiming || '');
  // The fee itself is never sent: the server reads it from Fee Master. Only the discount is editable.
  put('sem', values.sem);
  put('discount', toAmount(values.discount) ?? 0);
  put('discountNote', capFirst(values.discountNote || ''));
  if (mode === 'create') put('totalPaid', toAmount(values.initialPaid) ?? 0);

  for (const key of SCALAR_FIELDS) {
    put(key, CAPITALIZED_FIELDS.includes(key) ? capFirst(values[key] ?? '') : values[key] ?? '');
  }

  put('formNotes', capFirst(values.notes ?? ''));
  fd.append('fees', JSON.stringify(values.fees || []));
  fd.append('marksLeft', JSON.stringify(values.marksLeft || {}));
  fd.append('marksRight', JSON.stringify(values.marksRight || {}));

  if (photoFile) fd.append('profileImage', photoFile);
  else if (removeProfileImage) put('removeProfileImage', 'true');

  return fd;
}

