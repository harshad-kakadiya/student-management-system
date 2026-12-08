import { REGISTER_BRAND } from '../config/brand.js';
import { HEADER_H, HEADER_W } from '../components/students/RegisterHeader.jsx';
import { renderHeaderPng } from '../components/students/registerHeaderRaster.js';
import { buildLedger, termTitle } from './feeLedger.js';
import { admissionFromStudent } from './studentForm.js';
import { formatDate, formatStandard } from './helpers.js';

/**
 * Student PDF: the same letterhead as the attendance register, a short student card, then only the
 * sections the admin selected: personal (+ parents) details, notes and the complete fee history.
 *
 * The standard PDF fonts have no rupee sign, so amounts are written as "Rs. 1,500".
 */

const PAGE_MARGIN = 10;
const NAVY = [25, 43, 80];
const GOLD = [210, 150, 45];
const INK = [15, 23, 42];
const MUTED = [100, 116, 139];
const GREEN = [4, 120, 87];
const RED = [190, 18, 60];
const AMBER = [180, 83, 9];
const META_BG = [244, 247, 251];
const META_BORDER = [213, 222, 233];

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const rs = (value) => {
  const n = Number(value);
  return `Rs. ${number.format(Number.isFinite(n) ? n : 0)}`;
};

const slug = (text) =>
  String(text || 'student')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'student';

const feesOnly = (sections) => !!sections.fees && !sections.personal && !sections.notes;

export const studentPdfFileName = (student, sections) =>
  `${feesOnly(sections) ? 'fee-statement' : 'student-details'}-${slug(student.fullName)}.pdf`;

/**
 * @param sections { personal?: boolean, notes?: boolean, fees?: boolean }
 */
export async function buildStudentPdf({
  student,
  payments = [],
  notes = [],
  brand = REGISTER_BRAND,
  sections = { fees: true },
}) {
  const info = admissionFromStudent(student);
  const onlyFees = feesOnly(sections);
  const reportBrand = { ...brand, reportTitle: onlyFees ? 'STUDENT FEE STATEMENT' : 'STUDENT DETAILS' };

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
    if (y + needed > pageH - 16) {
      doc.addPage();
      y = 14;
    }
  };
  const tableMargin = { left: PAGE_MARGIN, right: PAGE_MARGIN, top: 14, bottom: 16 };

  // ---- Letterhead (identical SVG design as the register, rasterised) ----
  try {
    const header = await renderHeaderPng({ brand: reportBrand, scale: 3 });
    const headerW = usableW + 1;
    const headerH = (headerW * HEADER_H) / HEADER_W;
    doc.addImage(header.dataUrl, 'PNG', PAGE_MARGIN - 0.5, y, headerW, headerH, undefined, 'FAST');
    y += headerH + 4;
  } catch {
    y += 4;
  }

  // ---- Student card ----
  const contact = info.fatherMobile || info.motherMobile || info.contactNumber || '-';
  const cells = [
    ['Student', student.fullName || '-'],
    ['Standard', student.standard ? `${formatStandard(student.standard)}${student.sem ? ` · Sem ${student.sem}` : ''}` : '-'],
    ['Academic year', student.academicYear || '-'],
    ["Father's name", info.fatherName || '-'],
    ['Contact', contact],
    ['Date', formatDate(new Date())],
  ];
  const cardH = 24;
  doc.setFillColor(...META_BG);
  doc.setDrawColor(...META_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(PAGE_MARGIN, y, usableW, cardH, 1.4, 1.4, 'FD');
  const cardColW = usableW / 3;
  cells.forEach(([label, value], i) => {
    const x = PAGE_MARGIN + cardColW * (i % 3) + 5;
    const top = y + 4.5 + Math.floor(i / 3) * 10.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x, top);
    doc.setFontSize(10);
    doc.setTextColor(...NAVY);
    doc.text(doc.splitTextToSize(String(value), cardColW - 8)[0], x, top + 5);
  });
  y += cardH + 6;

  // ---- helpers ----
  const sectionTitle = (text) => {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(text, PAGE_MARGIN, y + 4);
    doc.setDrawColor(...META_BORDER);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN, y + 6.5, PAGE_MARGIN + usableW, y + 6.5);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.8);
    doc.line(PAGE_MARGIN, y + 6.5, PAGE_MARGIN + 16, y + 6.5);
    y += 10.5;
  };

  const subTitle = (text) => {
    ensureSpace(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(text.toUpperCase(), PAGE_MARGIN, y + 3);
    y += 5;
  };

  /** Label/value grid, 3 per row (same look as the profile screen). A lone field uses the full width. */
  const detailGrid = (items) => {
    const colW = usableW / 3;
    for (let i = 0; i < items.length; i += 3) {
      const row = items.slice(i, i + 3);
      // One field alone on a row (e.g. Address) gets the full page width so it stays on one line.
      const cellW = row.length === 1 ? usableW : colW;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const lines = row.map(([, v]) =>
        doc.splitTextToSize(String(v || '-').replace(/\s+/g, ' ').trim() || '-', cellW - 6),
      );
      const rowH = Math.max(...lines.map((l) => l.length)) * 4.2 + 8.5;
      ensureSpace(rowH);
      row.forEach(([label], c) => {
        const x = PAGE_MARGIN + c * colW;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...MUTED);
        doc.text(label.toUpperCase(), x, y + 3);
        doc.setFontSize(9.5);
        doc.setTextColor(...INK);
        doc.text(lines[c], x, y + 7.8);
      });
      doc.setDrawColor(...META_BORDER);
      doc.setLineWidth(0.2);
      doc.line(PAGE_MARGIN, y + rowH - 1.5, PAGE_MARGIN + usableW, y + rowH - 1.5);
      y += rowH;
    }
    y += 4;
  };

  // ---- Personal + parents ----
  if (sections.personal) {
    const address = (
      info.address || [info.flatNo, info.streetNo, info.society, info.area, info.pincode].filter(Boolean).join(', ')
    )
      .replace(/\s+/g, ' ')
      .trim();
    sectionTitle('Personal details');
    subTitle('Student');
    detailGrid([
      ['First name', student.firstName],
      ['Surname', student.surname],
      ['Gender', info.gender],
      ['Date of birth', info.dob ? formatDate(info.dob) : ''],
      ['Contact number', info.contactNumber],
      ['Standard', student.standard],
      ['Semester', info.sem],
      ['Last std. percentage', info.lastPercentage],
      ['School', info.school],
      ['Board', info.board],
      ['Batch name', student.batchName],
      ['Batch timing', student.batchTiming],
      ['Joining date', info.joiningDate ? formatDate(info.joiningDate) : ''],
      ['Reference', info.reference],
      ['Form no.', info.formNo],
      ['Address', address],
    ]);
    subTitle('Parents');
    detailGrid([
      ["Father's name", info.fatherName],
      ["Father's mobile", info.fatherMobile],
      ["Mother's name", info.motherName],
      ["Mother's mobile", info.motherMobile],
      ['Occupation', info.occupation],
    ]);
    y += 2;
  }

  // ---- Notes ----
  if (sections.notes) {
    sectionTitle('Notes & reminders');
    if (!notes.length) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text('No notes added for this student.', PAGE_MARGIN, y + 3);
      y += 12;
    } else {
      autoTable(doc, {
        startY: y,
        head: [['#', 'Note', 'Reminder', 'Status', 'Added']],
        body: notes.map((n, i) => [
          String(i + 1),
          [n.title, n.content].filter(Boolean).join('\n') || '-',
          n.reminderDate ? formatDate(n.reminderDate) : '-',
          n.resolved ? 'Resolved' : 'Pending',
          n.createdAt ? formatDate(n.createdAt) : '-',
        ]),
        theme: 'grid',
        styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: META_BORDER, lineWidth: 0.2, textColor: INK, valign: 'top' },
        headStyles: { fillColor: META_BG, textColor: MUTED, fontStyle: 'bold', fontSize: 7.5 },
        columnStyles: {
          0: { cellWidth: 8, halign: 'center' },
          2: { cellWidth: 25 },
          3: { cellWidth: 22 },
          4: { cellWidth: 25 },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 3) {
            data.cell.styles.textColor = data.cell.raw === 'Resolved' ? GREEN : AMBER;
            data.cell.styles.fontStyle = 'bold';
          }
        },
        margin: tableMargin,
        tableWidth: usableW,
      });
      y = doc.lastAutoTable.finalY + 8;
    }
  }

  // ---- Fees ----
  if (sections.fees) {
    const ledger = buildLedger(student, payments);
    const terms = ledger.terms;
    const total = ledger.total;

    sectionTitle('Fee history');

    if (!terms.length) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text('This student has no fee record yet.', PAGE_MARGIN, y + 3);
      y += 12;
    } else {
      // all-semester summary
      const boxes = [
        ['TOTAL FEE (ALL SEMESTERS)', rs(total.fee), NAVY, 'After discount'],
        [
          'TOTAL DISCOUNT',
          rs(total.discount),
          AMBER,
          total.discount > 0 ? `Fee before discount ${rs(total.fee + total.discount)}` : 'No discount given',
        ],
        ['TOTAL PAID', rs(total.paid), GREEN, `${terms.reduce((n, t) => n + t.payments.length, 0)} payment(s)`],
        [
          'REMAINING NOW',
          rs(total.remaining),
          total.remaining > 0 ? RED : GREEN,
          total.remaining > 0 ? 'Still to pay' : 'All paid',
        ],
      ];
      const gap = 3;
      const boxW = (usableW - gap * 3) / 4;
      ensureSpace(26);
      boxes.forEach(([label, value, color, hint], i) => {
        const x = PAGE_MARGIN + i * (boxW + gap);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...META_BORDER);
        doc.setLineWidth(0.25);
        doc.roundedRect(x, y, boxW, 19, 1.4, 1.4, 'FD');
        doc.setFillColor(...GOLD);
        doc.rect(x, y + 2, 0.9, 15, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(...MUTED);
        doc.text(label, x + 3.5, y + 5);
        doc.setFontSize(12.5);
        doc.setTextColor(...color);
        doc.text(value, x + 3.5, y + 11.5);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(...MUTED);
        doc.text(doc.splitTextToSize(hint, boxW - 5)[0], x + 3.5, y + 16);
      });
      y += 19 + 7;

      // one block per semester
      terms.forEach((t) => {
        ensureSpace(48);

        const settled = t.current ? t.pendingEnd === 0 : t.ownLeftNow === 0;
        const left = t.current ? t.pendingEnd : t.ownLeftNow;
        const statusText = settled ? 'All paid' : `${rs(left)} ${t.current ? 'still to pay' : 'of this semester is unpaid'}`;

        doc.setFillColor(...NAVY);
        doc.roundedRect(PAGE_MARGIN, y, usableW, 8, 1.4, 1.4, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(255, 255, 255);
        doc.text(`${termTitle(t)}  ·  ${t.year}${t.current ? '  (Current)' : ''}`, PAGE_MARGIN + 4, y + 5.4);
        doc.setFontSize(8.5);
        doc.setTextColor(...(settled ? [167, 243, 208] : [253, 230, 138]));
        doc.text(statusText, PAGE_MARGIN + usableW - 4, y + 5.4, { align: 'right' });
        y += 10;

        autoTable(doc, {
          startY: y,
          head: [[
            'Fee (Fee Master)',
            'Discount',
            'Old pending fee',
            'Total to pay',
            'Paid',
            t.current ? 'Still to pay' : 'Left unpaid',
          ]],
          body: [[
            rs(t.base),
            t.discount > 0 ? `- ${rs(t.discount)}` : rs(0),
            rs(t.carriedIn),
            rs(t.payable),
            rs(t.paid),
            rs(t.pendingEnd),
          ]],
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 1.8, lineColor: META_BORDER, lineWidth: 0.2, textColor: INK, halign: 'center' },
          headStyles: { fillColor: META_BG, textColor: MUTED, fontSize: 7, fontStyle: 'bold' },
          bodyStyles: { fontStyle: 'bold' },
          columnStyles: {
            1: { textColor: AMBER },
            2: { textColor: t.carriedIn > 0 ? RED : INK },
            4: { textColor: GREEN },
            5: { textColor: t.pendingEnd > 0 ? RED : GREEN },
          },
          margin: tableMargin,
          tableWidth: usableW,
        });
        y = doc.lastAutoTable.finalY + 2.5;

        if (t.note) {
          const wrapped = doc.splitTextToSize(`Discount note: ${t.note}`, usableW);
          ensureSpace(wrapped.length * 3.6 + 2);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.8);
          doc.setTextColor(...MUTED);
          doc.text(wrapped, PAGE_MARGIN, y + 2.6);
          y += wrapped.length * 3.6 + 1.5;
        }

        ensureSpace(22);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...NAVY);
        doc.text(`Transactions · ${termTitle(t)}`, PAGE_MARGIN, y + 3);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(
          `${t.payments.length} payment${t.payments.length === 1 ? '' : 's'} · ${rs(t.paid)}`,
          PAGE_MARGIN + usableW,
          y + 3,
          { align: 'right' },
        );
        y += 5;

        if (t.payments.length === 0) {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(8.5);
          doc.setTextColor(...MUTED);
          doc.text('No payment was made in this semester.', PAGE_MARGIN, y + 4);
          y += 12;
        } else {
          autoTable(doc, {
            startY: y,
            head: [['#', 'Date', 'Amount', 'Mode', 'Used for', 'Remarks']],
            body: t.payments.map((p, i) => [
              String(i + 1),
              formatDate(p.date),
              rs(p.amount),
              p.mode || '-',
              p.parts.length
                ? p.parts
                    .map(
                      (part) =>
                        `${rs(part.amount)} - ${
                          part.index === t.index ? 'this semester fee' : `old pending fee of ${termTitle(terms[part.index])}`
                        }`,
                    )
                    .join('\n')
                : '-',
              p.remarks || '-',
            ]),
            theme: 'grid',
            styles: { fontSize: 8, cellPadding: 1.6, lineColor: META_BORDER, lineWidth: 0.2, textColor: INK, valign: 'middle' },
            headStyles: { fillColor: META_BG, textColor: MUTED, fontStyle: 'bold', fontSize: 7.5 },
            columnStyles: {
              0: { cellWidth: 8, halign: 'center' },
              1: { cellWidth: 24 },
              2: { cellWidth: 26, halign: 'right', fontStyle: 'bold', textColor: GREEN },
              3: { cellWidth: 24 },
              4: { cellWidth: 60 },
            },
            margin: tableMargin,
            tableWidth: usableW,
          });
          y = doc.lastAutoTable.finalY + 8;
        }
      });
    }
  }

  // ---- Footer on every page ----
  const pages = doc.getNumberOfPages();
  const instituteName = [brand.namePrimary, brand.nameSecondary].filter(Boolean).join(' ');
  const what = onlyFees ? 'Fee statement' : 'Student details';
  for (let i = 1; i <= pages; i += 1) {
    doc.setPage(i);
    doc.setDrawColor(...META_BORDER);
    doc.setLineWidth(0.3);
    doc.line(PAGE_MARGIN, pageH - 11, pageW - PAGE_MARGIN, pageH - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(`${instituteName} · ${what} of ${student.fullName || 'student'}`, PAGE_MARGIN, pageH - 7);
    doc.text(`Page ${i} of ${pages}`, pageW - PAGE_MARGIN, pageH - 7, { align: 'right' });
  }

  return doc;
}

/** Print through a hidden iframe (no new tab, no browser date/URL headers). */
export function printPdf(doc) {
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  document.getElementById('student-pdf-print-frame')?.remove();

  const frame = document.createElement('iframe');
  frame.id = 'student-pdf-print-frame';
  frame.title = 'Print student PDF';
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  frame.src = blobUrl;
  document.body.appendChild(frame);
  frame.addEventListener(
    'load',
    () => {
      setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(blobUrl);
      }, 120_000);
    },
    { once: true },
  );
}
