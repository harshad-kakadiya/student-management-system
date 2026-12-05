import { REGISTER_BRAND } from '../config/brand.js';
import { HEADER_H, HEADER_W } from '../components/students/RegisterHeader.jsx';
import { renderHeaderPng } from '../components/students/registerHeaderRaster.js';
import { formatDate } from './helpers.js';

/**
 * All-students fee overview PDF (portrait). Same letterhead as the register.
 * Students are grouped by Standard. Full Name includes the father's name.
 * Ends with a grand total of Total Fee / Paid Fee / Remaining across all standards.
 */

const PAGE_MARGIN = 10;
const NAVY = [25, 43, 80];
const INK = [15, 23, 42];
const MUTED = [100, 116, 139];
const GREEN = [4, 120, 87];
const RED = [190, 18, 60];
const META_BG = [244, 247, 251];
const META_BORDER = [213, 222, 233];

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (value) => {
  const n = Number(value);
  return `Rs. ${number.format(Number.isFinite(n) ? n : 0)}`;
};

const titleCase = (value) =>
  String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

/** Same style as the attendance register: Surname FirstName FatherName. */
const displayName = (s) => {
  const surname = titleCase(s.surname);
  const first = titleCase(s.firstName);
  const father = titleCase(s.fatherName);
  const built = [surname, first, father].filter(Boolean).join(' ');
  if (built) return built;
  const base = titleCase(s.fullName) || [first, surname].filter(Boolean).join(' ');
  return father ? `${base} ${father}`.trim() : base || '-';
};

/** Sort by standard (numeric), then by name. */
export function sortStudentsByStandard(students) {
  return [...students].sort((a, b) => {
    const sa = Number(a.standard);
    const sb = Number(b.standard);
    const na = Number.isFinite(sa) ? sa : 999;
    const nb = Number.isFinite(sb) ? sb : 999;
    if (na !== nb) return na - nb;
    return displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' });
  });
}

/** Group already-sorted students into [{ standard, students }]. */
export function groupByStandard(students) {
  const groups = [];
  for (const s of sortStudentsByStandard(students)) {
    const key = String(s.standard ?? '');
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.students.push(s);
    else groups.push({ key, standard: s.standard ?? '-', students: [s] });
  }
  return groups;
}

export const studentsListFileName = () => {
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `students-list-${stamp}.pdf`;
};

export async function buildStudentsListPdf({ students = [], brand = REGISTER_BRAND } = {}) {
  const groups = groupByStandard(students);
  const reportBrand = { ...brand, reportTitle: 'ALL STUDENTS LIST' };

  const totals = students.reduce(
    (acc, s) => {
      acc.total += Number(s.totalFee) || 0;
      acc.paid += Number(s.paidFee) || 0;
      acc.remaining += Number(s.remainingFee) || 0;
      return acc;
    },
    { total: 0, paid: 0, remaining: 0 },
  );

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usableW = pageW - PAGE_MARGIN * 2;
  let y = 6;

  const ensureSpace = (needed) => {
    if (y + needed > pageH - 14) {
      doc.addPage();
      y = 12;
    }
  };

  // ---- Letterhead ----
  try {
    const header = await renderHeaderPng({ brand: reportBrand, scale: 3 });
    const headerW = usableW + 1;
    const headerH = (headerW * HEADER_H) / HEADER_W;
    doc.addImage(header.dataUrl, 'PNG', PAGE_MARGIN - 0.5, y, headerW, headerH, undefined, 'FAST');
    y += headerH + 3;
  } catch {
    y += 3;
  }

  // ---- Meta bar ----
  const stdLabel = groups.map((g) => g.standard).join(', ') || '-';
  const metaH = 10;
  doc.setFillColor(...META_BG);
  doc.setDrawColor(...META_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(PAGE_MARGIN, y, usableW, metaH, 1.4, 1.4, 'FD');
  const metaItems = [
    { label: 'Date:', value: formatDate(new Date()) },
    { label: 'Standards:', value: stdLabel },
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
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    const pair = `${item.label} ${item.value}`;
    const pairW = doc.getTextWidth(pair);
    const textX = colLeft + (metaColW - pairW) / 2;
    doc.text(item.label, textX, textY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...INK);
    doc.text(item.value, textX + doc.getTextWidth(`${item.label} `), textY);
  });
  y += metaH + 5;

  if (!groups.length) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(...MUTED);
    doc.text('No students to list.', PAGE_MARGIN, y + 6);
  } else {
    const tableMargin = { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 12, bottom: 14 };
    const head = [['#', 'Full Name', 'Std', "Father's Contact", "Mother's Contact", 'Total Fee', 'Paid Fee', 'Remaining']];
    // Portrait widths (sum ≈ usableW ≈ 190mm)
    const columnStyles = {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 42, fontStyle: 'bold', halign: 'left' },
      2: { cellWidth: 10, halign: 'center' },
      3: { cellWidth: 26, halign: 'left' },
      4: { cellWidth: 26, halign: 'left' },
      5: { cellWidth: 26, halign: 'right' },
      6: { cellWidth: 26, halign: 'right', textColor: GREEN, fontStyle: 'bold' },
      7: { cellWidth: 26, halign: 'right', fontStyle: 'bold' },
    };

    for (const group of groups) {
      ensureSpace(30);

      doc.setFillColor(...NAVY);
      doc.roundedRect(PAGE_MARGIN, y, usableW, 7.5, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(255, 255, 255);
      doc.text(`Standard ${group.standard}`, PAGE_MARGIN + 3.5, y + 5.1);
      doc.setFontSize(8.5);
      doc.text(
        `${group.students.length} student${group.students.length === 1 ? '' : 's'}`,
        PAGE_MARGIN + usableW - 3.5,
        y + 5.1,
        { align: 'right' },
      );
      y += 9;

      autoTable(doc, {
        startY: y,
        head,
        body: group.students.map((s, i) => [
          String(i + 1),
          displayName(s),
          String(s.standard ?? '-'),
          s.fatherMobile || '-',
          s.motherMobile || '-',
          rs(s.totalFee),
          rs(s.paidFee),
          rs(s.remainingFee),
        ]),
        theme: 'grid',
        styles: {
          fontSize: 7.5,
          cellPadding: 1.4,
          lineColor: META_BORDER,
          lineWidth: 0.2,
          textColor: INK,
          valign: 'middle',
          overflow: 'linebreak',
        },
        headStyles: {
          fillColor: META_BG,
          textColor: MUTED,
          fontStyle: 'bold',
          fontSize: 7,
          halign: 'center',
        },
        columnStyles,
        margin: tableMargin,
        tableWidth: usableW,
      });
      y = doc.lastAutoTable.finalY + 6;
    }

    // ---- Grand total (all standards together) ----
    ensureSpace(28);
    doc.setFillColor(...NAVY);
    doc.roundedRect(PAGE_MARGIN, y, usableW, 7.5, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(255, 255, 255);
    doc.text('Grand total · All standards', PAGE_MARGIN + 3.5, y + 5.1);
    doc.setFontSize(8.5);
    doc.text(
      `${students.length} student${students.length === 1 ? '' : 's'}`,
      PAGE_MARGIN + usableW - 3.5,
      y + 5.1,
      { align: 'right' },
    );
    y += 9;

    const gap = 3;
    const boxW = (usableW - gap * 2) / 3;
    const boxes = [
      ['TOTAL FEE', rs(totals.total), NAVY],
      ['TOTAL PAID', rs(totals.paid), GREEN],
      ['TOTAL REMAINING', rs(totals.remaining), totals.remaining > 0 ? RED : GREEN],
    ];
    boxes.forEach(([label, value, color], i) => {
      const x = PAGE_MARGIN + i * (boxW + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...META_BORDER);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, y, boxW, 16, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...MUTED);
      doc.text(label, x + 3.5, y + 5);
      doc.setFontSize(12);
      doc.setTextColor(...color);
      doc.text(value, x + 3.5, y + 12);
    });
    y += 18;
  }

  // ---- Footer ----
  const pages = doc.getNumberOfPages();
  const instituteName = [brand.namePrimary, brand.nameSecondary].filter(Boolean).join(' ');
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...META_BORDER);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN, pageH - 9, pageW - PAGE_MARGIN, pageH - 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`${instituteName} · All students list`, PAGE_MARGIN, pageH - 5.5);
    doc.text(`Page ${i} of ${pages}`, pageW - PAGE_MARGIN, pageH - 5.5, { align: 'right' });
  }

  return doc;
}
