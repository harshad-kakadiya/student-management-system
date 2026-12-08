import * as XLSX from 'xlsx';
import { createEmptyForm, SUBJECTS, STD_OPTIONS, SEM_OPTIONS } from './studentForm.js';

/** @typedef {{ key: string, header: string, sample: string, note: string }} ExcelColumn */

export const EXCEL_COLUMNS = [
  { key: 'formNo', header: 'Form No', sample: '1001', note: 'Admission form number' },
  { key: 'firstName', header: 'First Name', sample: 'Harshad', note: 'Required' },
  { key: 'surname', header: 'Surname', sample: 'Kakadiya', note: 'Required' },
  { key: 'fatherName', header: "Father's Name", sample: 'Nileshbhai', note: "Father's name" },
  { key: 'motherName', header: "Mother's Name", sample: 'Sdn', note: "Mother's name" },
  { key: 'fatherMobile', header: "Father's Mobile", sample: '9879918144', note: "Father's mobile" },
  { key: 'motherMobile', header: "Mother's Mobile", sample: '9510958088', note: "Mother's mobile" },
  { key: 'occupation', header: 'Occupation', sample: 'Business', note: 'Parent occupation' },
  { key: 'std', header: 'Std', sample: '2', note: 'Standard code from Settings → Standards (required). Fee amount comes from Fee Master.' },
  { key: 'sem', header: 'Sem', sample: '1', note: 'Semester 1 or 2 (required)' },
  { key: 'batchName', header: 'Batch Name', sample: 'A', note: 'Batch / division label on form' },
  { key: 'lastPercentage', header: 'Last Std Percentage', sample: '89', note: 'Last standard percentage' },
  { key: 'school', header: 'School', sample: 'JBS Education', note: 'Previous / current school' },
  { key: 'dob', header: 'Date of Birth', sample: '05/12/2015', note: 'DD/MM/YYYY or YYYY-MM-DD' },
  { key: 'board', header: 'Board', sample: 'GSEB', note: 'GSEB / CBSE / ICSE / IGCSE' },
  { key: 'flatNo', header: 'Flat No', sample: '175', note: 'Flat number' },
  { key: 'streetNo', header: 'Street No', sample: '123', note: 'Street number' },
  { key: 'pincode', header: 'Pincode', sample: '395006', note: 'Up to 5–6 digits (form shows 5 boxes)' },
  { key: 'society', header: 'Society', sample: 'Tirupati', note: 'Society name' },
  { key: 'area', header: 'Area', sample: 'Yogichowk, Surat', note: 'Area / city' },
  { key: 'reference', header: 'Reference', sample: 'Darshil', note: 'Reference detail' },
  { key: 'joiningDate', header: 'Joining Date', sample: '05/12/2026', note: 'DD/MM/YYYY or YYYY-MM-DD' },
  { key: 'discount', header: 'Discount', sample: '0', note: 'Optional discount (₹). Base fee is from Fee Master.' },
  { key: 'initialPaid', header: 'Initial Paid', sample: '0', note: 'Optional amount paid at admission (₹)' },
  { key: 'gender', header: 'Gender', sample: 'Male', note: 'Male / Female / Other' },
  { key: 'contactNumber', header: 'Contact Number', sample: '', note: 'Optional student contact' },
  { key: 'branchHead', header: 'Branch Head', sample: '', note: 'Branch head name / sign text' },
  { key: 'parentsHead', header: "Parents' Head", sample: '', note: "Parents' signature label text" },
  { key: 'notes', header: 'Student Notes', sample: '', note: 'Notes on page 2; Alt+Enter for new lines' },
];

function cellText(value) {
  if (value == null) return '';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return String(value).trim();
}

function excelSerialToIso(serial) {
  const utc = Date.UTC(1899, 11, 30) + Math.round(serial * 86400000);
  const date = new Date(utc);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateToIso(value) {
  if (value == null || value === '') return '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 20000 && value < 80000) return excelSerialToIso(value);
    return '';
  }
  const raw = String(value).trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const slash = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (slash) {
    const day = slash[1].padStart(2, '0');
    const month = slash[2].padStart(2, '0');
    return `${slash[3]}-${month}-${day}`;
  }
  return raw;
}

function normalizeHeader(header) {
  return header.trim().toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}

function buildHeaderMap(headers) {
  const byNorm = new Map();
  for (const col of EXCEL_COLUMNS) {
    byNorm.set(normalizeHeader(col.header), col.key);
    byNorm.set(normalizeHeader(col.key), col.key);
  }
  // Aliases
  byNorm.set('name', 'name');
  byNorm.set('student name', 'name');
  byNorm.set('standard', 'std');
  byNorm.set('semester', 'sem');

  const map = new Map();
  headers.forEach((header, index) => {
    const key = byNorm.get(normalizeHeader(header));
    if (key) map.set(index, key);
  });
  return map;
}

function splitFullName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: '', surname: '' };
  if (parts.length === 1) return { firstName: parts[0], surname: parts[0] };
  return { firstName: parts[0], surname: parts.slice(1).join(' ') };
}

function rowToForm(cells) {
  const form = createEmptyForm();
  let firstName = cells.firstName || '';
  let surname = cells.surname || '';
  if ((!firstName || !surname) && cells.name) {
    const split = splitFullName(cells.name);
    firstName = firstName || split.firstName;
    surname = surname || split.surname;
  }

  form.firstName = firstName;
  form.surname = surname;
  form.name = [firstName, surname].filter(Boolean).join(' ').trim();
  form.formNo = cells.formNo || '';
  form.fatherName = cells.fatherName || '';
  form.motherName = cells.motherName || '';
  form.fatherMobile = cells.fatherMobile || '';
  form.motherMobile = cells.motherMobile || '';
  form.occupation = cells.occupation || '';
  form.std = String(cells.std || '').replace(/[^\d]/g, '');
  form.standard = form.std;
  form.sem = String(cells.sem || '').replace(/[^\d]/g, '');
  form.batchName = cells.batchName || '';
  form.lastPercentage = cells.lastPercentage || '';
  form.school = cells.school || '';
  form.dob = parseDateToIso(cells.dob);
  form.dateOfBirth = form.dob;
  form.board = cells.board || '';
  form.flatNo = cells.flatNo || '';
  form.streetNo = cells.streetNo || '';
  form.pincode = (cells.pincode || '').replace(/\D/g, '').slice(0, 6);
  form.society = cells.society || '';
  form.area = cells.area || '';
  form.reference = cells.reference || '';
  form.joiningDate = parseDateToIso(cells.joiningDate);
  form.discount = cells.discount || '0';
  form.initialPaid = cells.initialPaid || '0';
  form.gender = cells.gender || '';
  form.contactNumber = cells.contactNumber || '';
  form.branchHead = cells.branchHead || '';
  form.parentsHead = cells.parentsHead || '';
  form.notes = cells.notes || '';
  form.resultName = form.name;
  form.resultClass = form.std;
  form.division = cells.batchName || '';

  // Fee table on the printed form is filled automatically from Fee Master after save.
  form.fees = [
    { sem: '', fees: '', paid: '', pending: '', signDate: '' },
    { sem: '', fees: '', paid: '', pending: '', signDate: '' },
    { sem: '', fees: '', paid: '', pending: '', signDate: '' },
    { sem: '', fees: '', paid: '', pending: '', signDate: '' },
  ];

  for (const subject of SUBJECTS) {
    form.marksLeft[subject] = { total: '', marks: '' };
    form.marksRight[subject] = { total: '', marks: '' };
  }

  return form;
}

function validateRow(form, excelRow, allowedStandards = STD_OPTIONS) {
  const errors = [];
  if (!form.firstName?.trim()) errors.push(`Row ${excelRow}: First Name is required.`);
  if (!form.surname?.trim()) errors.push(`Row ${excelRow}: Surname is required.`);
  if (!allowedStandards.includes(String(form.std))) {
    errors.push(
      `Row ${excelRow}: Std must be one of ${allowedStandards.join(', ')} (got "${form.std || ''}").`,
    );
  }
  if (!SEM_OPTIONS.includes(String(form.sem))) {
    errors.push(`Row ${excelRow}: Sem must be 1 or 2 (got "${form.sem || ''}").`);
  }
  return errors;
}

export function parseStudentsExcel(buffer, { standards = STD_OPTIONS } = {}) {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName =
    workbook.SheetNames.find((name) => normalizeHeader(name) !== 'instructions') ?? workbook.SheetNames[0];
  if (!sheetName) return { rows: [], errors: ['The Excel file has no sheets.'] };

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
  if (!matrix.length) return { rows: [], errors: ['The Students sheet is empty.'] };

  const headerRow = (matrix[0] ?? []).map((value) => cellText(value));
  const headerMap = buildHeaderMap(headerRow);
  const mapped = new Set(headerMap.values());
  if (!mapped.has('firstName') && !mapped.has('name')) {
    return {
      rows: [],
      errors: ['Missing required column: First Name (or Name). Download the sample Excel and keep the header row.'],
    };
  }

  const rows = [];
  const errors = [];

  for (let r = 1; r < matrix.length; r += 1) {
    const line = matrix[r] ?? [];
    if (!line.some((value) => cellText(value))) continue;

    const cells = {};
    headerMap.forEach((key, index) => {
      const raw = line[index];
      if (key === 'dob' || key === 'joiningDate') cells[key] = parseDateToIso(raw);
      else cells[key] = cellText(raw);
    });

    const form = rowToForm(cells);
    const rowErrors = validateRow(form, r + 1, standards);
    if (rowErrors.length) {
      errors.push(...rowErrors);
      continue;
    }
    rows.push({ index: r + 1, data: form });
  }

  if (!rows.length && !errors.length) errors.push('No student rows found under the header.');
  return { rows, errors };
}

function buildSampleWorkbook() {
  const headers = EXCEL_COLUMNS.map((col) => col.header);
  const sample1 = EXCEL_COLUMNS.map((col) => col.sample);
  const sample2 = EXCEL_COLUMNS.map((col) => {
    if (col.key === 'formNo') return '1002';
    if (col.key === 'firstName') return 'Monil';
    if (col.key === 'surname') return 'Patel';
    if (col.key === 'fatherName') return 'Kiranbhai';
    if (col.key === 'motherName') return 'Nisha';
    if (col.key === 'fatherMobile') return '9988776655';
    if (col.key === 'std') return '5';
    if (col.key === 'sem') return '2';
    if (col.key === 'batchName') return 'B';
    if (col.key === 'school') return 'JBS Education';
    if (col.key === 'dob') return '03/11/2014';
    if (col.key === 'board') return 'CBSE';
    if (col.key === 'joiningDate') return '01/06/2026';
    return '';
  });

  const students = XLSX.utils.aoa_to_sheet([headers, sample1, sample2]);
  students['!cols'] = headers.map((header) => ({ wch: Math.min(28, Math.max(12, header.length + 2)) }));

  const guide = XLSX.utils.aoa_to_sheet([
    ['Column', 'Key', 'How to fill'],
    ...EXCEL_COLUMNS.map((col) => [col.header, col.key, col.note]),
    [],
    ['Tips'],
    ['1. Keep the header row exactly as given in the Students sheet.'],
    ['2. One student = one row. Required: First Name, Surname, Std (from Settings → Standards), Sem (1 or 2).'],
    ['3. Do not put fee rows in Excel — Fee Master sets the fee for Std + Sem. Use Discount / Initial Paid if needed.'],
    ['4. Dates: prefer DD/MM/YYYY (example 15/08/2010).'],
    ['5. Photos are not imported from Excel.'],
    ['6. After upload, students are saved and filled admission form PDFs download as a ZIP.'],
  ]);
  guide['!cols'] = [{ wch: 24 }, { wch: 22 }, { wch: 64 }];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, students, 'Students');
  XLSX.utils.book_append_sheet(workbook, guide, 'Instructions');
  return workbook;
}

export function downloadSampleExcel() {
  const workbook = buildSampleWorkbook();
  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Student-Bulk-Import-Sample.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function isExcelFile(file) {
  const name = (file?.name || '').toLowerCase();
  if (name.endsWith('.xlsx') || name.endsWith('.xls')) return true;
  const type = (file?.type || '').toLowerCase();
  return (
    type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    type === 'application/vnd.ms-excel' ||
    type === 'application/octet-stream'
  );
}
