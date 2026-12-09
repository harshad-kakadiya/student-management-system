import * as XLSX from 'xlsx';
import { REGISTER_BRAND } from '../config/brand.js';
import { HEADER_H, HEADER_W } from '../components/students/RegisterHeader.jsx';
import { renderHeaderPng } from '../components/students/registerHeaderRaster.js';
import { formatCurrency, formatDate, formatStandard } from './helpers.js';

const PAGE_MARGIN = 10;
const NAVY = [25, 43, 80];
const INK = [15, 23, 42];
const META_BG = [244, 247, 251];
const META_BORDER = [213, 222, 233];

const dash = (v) => {
  const s = String(v ?? '').trim();
  return s || '—';
};

const titleCase = (value) =>
  String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

/** Same style as register / all-students PDF: Surname FirstName FatherName. */
const fullName = (s) => {
  const surname = titleCase(s.surname);
  const first = titleCase(s.firstName);
  const father = titleCase(s.fatherName);
  const built = [surname, first, father].filter(Boolean).join(' ');
  if (built) return built;
  return dash(s.fullName);
};

/** Built-in report columns (value columns). Blank columns are added in the modal. */
export const REPORT_FIELD_COLUMNS = [
  { key: 'fullName', label: 'Student name', get: fullName },
  { key: 'firstName', label: 'First name', get: (s) => dash(s.firstName) },
  { key: 'surname', label: 'Surname', get: (s) => dash(s.surname) },
  { key: 'standard', label: 'Std', get: (s) => dash(formatStandard(s.standard) || s.standard) },
  { key: 'sem', label: 'Sem', get: (s) => dash(s.sem) },
  { key: 'batchName', label: 'Batch', get: (s) => dash(s.batchName) },
  { key: 'fatherName', label: "Father's name", get: (s) => dash(s.fatherName) },
  { key: 'fatherMobile', label: "Father's contact", get: (s) => dash(s.fatherMobile) },
  { key: 'motherName', label: "Mother's name", get: (s) => dash(s.motherName) },
  { key: 'motherMobile', label: "Mother's contact", get: (s) => dash(s.motherMobile) },
  { key: 'contactNumber', label: 'Student contact', get: (s) => dash(s.contactNumber) },
  { key: 'totalFee', label: 'Total fee', get: (s) => formatCurrency(s.totalFee) },
  { key: 'paidFee', label: 'Paid fee', get: (s) => formatCurrency(s.paidFee) },
  { key: 'remainingFee', label: 'Remaining', get: (s) => formatCurrency(s.remainingFee) },
  { key: 'feeStatus', label: 'Fee status', get: (s) => dash(s.feeStatus) },
  { key: 'school', label: 'School', get: (s) => dash(s.school) },
  { key: 'dateOfBirth', label: 'Date of birth', get: (s) => formatDate(s.dateOfBirth) },
  { key: 'address', label: 'Address', get: (s) => dash(s.address) },
];

const FIELD_MAP = Object.fromEntries(REPORT_FIELD_COLUMNS.map((c) => [c.key, c]));

export function reportColumnHeader(col) {
  if (col.type === 'blank') return String(col.title || '').trim() || 'Blank';
  return FIELD_MAP[col.key]?.label || col.key;
}

export function reportCellValue(student, col) {
  if (col.type === 'blank') return '';
  const def = FIELD_MAP[col.key];
  return def ? def.get(student) : '';
}

export function buildStudentsReportSheet(students, columns) {
  const headers = columns.map(reportColumnHeader);
  const rows = students.map((s) => columns.map((col) => reportCellValue(s, col)));
  return [headers, ...rows];
}

function reportStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function studentsReportFileName(filters = {}, ext = 'xlsx') {
  const bits = [];
  if (filters.standard) bits.push(`std-${String(filters.standard).replace(/\s+/g, '')}`);
  if (filters.batchName) bits.push(`batch-${filters.batchName}`);
  if (filters.sem) bits.push(`sem-${filters.sem}`);
  const suffix = bits.length ? `-${bits.join('-')}` : '';
  return `students-report${suffix}-${reportStamp()}.${ext}`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function filterMetaLabel(filters = {}) {
  const parts = [];
  if (filters.search) parts.push(`Search: ${filters.search}`);
  if (filters.standard) parts.push(formatStandard(filters.standard) || filters.standard);
  if (filters.sem) parts.push(`Sem ${filters.sem}`);
  if (filters.batchName) parts.push(`Batch ${filters.batchName}`);
  if (filters.feeStatus) parts.push(filters.feeStatus);
  return parts.length ? parts.join(' · ') : 'All active students';
}

/** Download an .xlsx of the selected columns. */
export function downloadStudentsReportExcel(students, columns, filters = {}) {
  if (!columns?.length) throw new Error('Select at least one column.');
  const aoa = buildStudentsReportSheet(students, columns);
  const sheet = XLSX.utils.aoa_to_sheet(aoa);
  sheet['!cols'] = columns.map((col) => ({
    wch: Math.min(36, Math.max(12, reportColumnHeader(col).length + 4)),
  }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Report');
  const bytes = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([new Uint8Array(bytes)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    studentsReportFileName(filters, 'xlsx'),
  );
}

/**
 * Custom-column report PDF using the same letterhead as register / all-students PDF.
 */
export async function buildStudentsReportPdf({
  students = [],
  columns = [],
  filters = {},
  brand = REGISTER_BRAND,
} = {}) {
  if (!columns.length) throw new Error('Select at least one column.');

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const landscape = columns.length > 5;
  const doc = new jsPDF({
    orientation: landscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usableW = pageW - PAGE_MARGIN * 2;
  let y = 6;

  const reportBrand = { ...brand, reportTitle: 'STUDENTS REPORT' };

  try {
    const header = await renderHeaderPng({ brand: reportBrand, scale: 3 });
    const headerW = usableW + 1;
    const headerH = (headerW * HEADER_H) / HEADER_W;
    doc.addImage(header.dataUrl, 'PNG', PAGE_MARGIN - 0.5, y, headerW, headerH, undefined, 'FAST');
    y += headerH + 3;
  } catch {
    y += 3;
  }

  const metaH = 10;
  doc.setFillColor(...META_BG);
  doc.setDrawColor(...META_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(PAGE_MARGIN, y, usableW, metaH, 1.4, 1.4, 'FD');
  const metaItems = [
    { label: 'Date:', value: formatDate(new Date()) },
    { label: 'Filter:', value: filterMetaLabel(filters) },
    { label: 'Students:', value: String(students.length) },
  ];
  const metaColW = usableW / 3;
  metaItems.forEach((item, i) => {
    const colLeft = PAGE_MARGIN + metaColW * i;
    if (i > 0) {
      doc.setDrawColor(...META_BORDER);
      doc.setLineWidth(0.3);
      doc.line(colLeft, y + 2, colLeft, y + metaH - 2);
    }
    const textY = y + metaH / 2 + 1.15;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    const label = item.label;
    const value = String(item.value || '—');
    const maxValW = metaColW - 8 - doc.getTextWidth(`${label} `);
    let shown = value;
    while (shown.length > 3 && doc.getTextWidth(shown) > maxValW) {
      shown = `${shown.slice(0, -2)}…`;
    }
    const pair = `${label} ${shown}`;
    const pairW = doc.getTextWidth(pair);
    const textX = colLeft + Math.max(2, (metaColW - pairW) / 2);
    doc.text(label, textX, textY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK);
    doc.text(shown, textX + doc.getTextWidth(`${label} `), textY);
  });
  y += metaH + 4;

  const head = [columns.map(reportColumnHeader)];
  const body = students.map((s) => columns.map((col) => reportCellValue(s, col)));
  const colW = usableW / columns.length;
  const columnStyles = Object.fromEntries(
    columns.map((_, i) => [
      i,
      {
        cellWidth: colW,
        halign: 'left',
        fontStyle: i === 0 ? 'bold' : 'normal',
        fontSize: columns.length > 7 ? 7.5 : 8.5,
      },
    ]),
  );

  autoTable(doc, {
    startY: y,
    head,
    body,
    theme: 'grid',
    styles: {
      fontSize: columns.length > 7 ? 7.5 : 8.5,
      cellPadding: 1.2,
      lineColor: [30, 41, 59],
      lineWidth: 0.15,
      textColor: INK,
      valign: 'middle',
      overflow: 'linebreak',
      minCellHeight: 6.5,
    },
    headStyles: {
      fillColor: [241, 245, 249],
      textColor: INK,
      fontStyle: 'bold',
      fontSize: columns.length > 7 ? 7.5 : 8.5,
      halign: 'center',
    },
    columnStyles,
    margin: { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 10, bottom: 10 },
    tableWidth: usableW,
  });

  return doc;
}

export async function downloadStudentsReportPdf(students, columns, filters = {}, brand = REGISTER_BRAND) {
  const doc = await buildStudentsReportPdf({ students, columns, filters, brand });
  doc.save(studentsReportFileName(filters, 'pdf'));
}

/** Fetch every active student matching the given list filters (all pages). */
export async function fetchStudentsForReport(listFn, filters = {}) {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await listFn({
      search: filters.search || '',
      standard: filters.standard || '',
      feeStatus: filters.feeStatus || '',
      sem: filters.sem || '',
      batchName: filters.batchName || '',
      sortBy: filters.sortBy || 'firstName',
      sortDir: filters.sortDir || 'asc',
      page,
      limit: 100,
    });
    all.push(...(res.students || []));
    totalPages = Math.max(1, res.totalPages || 1);
    page += 1;
  } while (page <= totalPages);
  return all;
}
