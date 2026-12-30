import { REGISTER_BRAND } from '../config/brand.js';
import { HEADER_H, HEADER_W } from '../components/students/RegisterHeader.jsx';
import { renderHeaderPng } from '../components/students/registerHeaderRaster.js';
import { formatMonth, studentName } from './attendance.js';

export const REGISTER_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);
export const registerBatch = (batch) => (batch === 'none' ? '—' : batch);
export const presentCount = (marks) => Object.values(marks).filter((m) => m === 'P').length;
export const absentCount = (marks) => Object.values(marks).filter((m) => m === 'A').length;

const GREEN = [22, 163, 74];
const RED = [220, 38, 38];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const NAVY = rgb(REGISTER_BRAND.colors.navy);
const META_BG = rgb(REGISTER_BRAND.colors.metaBg);
const META_BORDER = rgb(REGISTER_BRAND.colors.metaBorder);

/** Filled version of the register PDF generated from Students. */
export async function buildAttendanceRegisterPdf({ month, standard, batch, days, students }, brand) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const marginX = 6;
  const usableW = doc.internal.pageSize.getWidth() - marginX * 2;
  let y = 3;

  try {
    const header = await renderHeaderPng({ brand, scale: 3 });
    const headerW = usableW + 1;
    const headerH = (headerW * HEADER_H) / HEADER_W;
    doc.addImage(header.dataUrl, 'PNG', marginX - 0.5, y, headerW, headerH, undefined, 'FAST');
    y += headerH + 2;
  } catch {
    y += 2;
  }

  const metaH = 10;
  doc.setFillColor(...META_BG);
  doc.setDrawColor(...META_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, usableW, metaH, 1.4, 1.4, 'FD');

  const meta = [
    ['Month:', formatMonth(month)],
    ['Standard:', standard],
    ['Batch:', registerBatch(batch)],
    ['Students:', String(students.length)],
  ];
  const colW = usableW / meta.length;
  meta.forEach(([label, value], i) => {
    const left = marginX + colW * i;
    if (i > 0) {
      doc.setDrawColor(...META_BORDER);
      doc.setLineWidth(0.3);
      doc.line(left, y + 2, left, y + metaH - 2);
    }
    const textY = y + metaH / 2 + 1.15;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    const x = left + (colW - doc.getTextWidth(`${label} ${value}`)) / 2;
    doc.text(label, x, textY);
    const lw = doc.getTextWidth(`${label} `);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 40, 60);
    doc.text(value, x + lw, textY);
  });
  y += metaH + 3;
  doc.setTextColor(0);

  const nameW = usableW * 0.16;
  const batchW = usableW * 0.04;
  const contactW = usableW * 0.08;
  const dayW = (usableW - nameW - batchW - contactW) / 33;
  const columnStyles = {
    0: { cellWidth: nameW, halign: 'left', fontStyle: 'bold', fontSize: 9.5 },
    1: { cellWidth: batchW, halign: 'center', fontStyle: 'bold', fontSize: 9 },
    2: { cellWidth: contactW, halign: 'left', fontStyle: 'bold', fontSize: 9 },
  };
  for (let i = 0; i < 33; i += 1) {
    columnStyles[i + 3] = { cellWidth: dayW, halign: 'center', fontStyle: 'bold', fontSize: 9 };
  }

  autoTable(doc, {
    startY: y,
    head: [['Student name', 'Batch', 'Contact', ...REGISTER_DAYS.map(String), 'P', 'A']],
    body: students.map((s) => [
      studentName(s),
      registerBatch(batch),
      s.contact || '—',
      ...REGISTER_DAYS.map((d) => s.marks[d] || ''),
      days.length ? String(presentCount(s.marks)) : '',
      days.length ? String(absentCount(s.marks)) : '',
    ]),
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 0.8,
      lineColor: [30, 41, 59],
      lineWidth: 0.15,
      textColor: [15, 23, 42],
      valign: 'middle',
      overflow: 'linebreak',
      minCellHeight: 7,
    },
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8, halign: 'center' },
    columnStyles,
    didParseCell: ({ section, column, cell }) => {
      if (column.index < 3) return;
      const v = cell.raw;
      if (column.index === 34 || (section === 'body' && v === 'P')) cell.styles.textColor = GREEN;
      else if (column.index === 35 || (section === 'body' && v === 'A')) cell.styles.textColor = RED;
    },
    margin: { left: marginX, right: marginX, top: 8, bottom: 6 },
    tableWidth: usableW,
  });
  return doc;
}

/** Print through a hidden iframe so no new tab opens. */
export function printPdf(doc) {
  doc.autoPrint();
  const url = doc.output('bloburl');
  document.getElementById('register-print-frame')?.remove();
  const frame = document.createElement('iframe');
  frame.id = 'register-print-frame';
  frame.title = 'Print register';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  frame.src = url;
  frame.addEventListener(
    'load',
    () =>
      setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(url);
      }, 120_000),
    { once: true },
  );
  document.body.appendChild(frame);
}
