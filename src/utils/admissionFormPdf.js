import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { AdmissionSheet, ResultSheet } from '../components/students/sheets.jsx';

const SHEET_WIDTH = 724;
const SHEET_HEIGHT = 1024;
const CAPTURE_SCALE = 2;

async function waitForImages(root) {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (image) =>
        new Promise((resolve) => {
          if (image.complete) {
            resolve();
            return;
          }
          image.onload = () => resolve();
          image.onerror = () => resolve();
        }),
    ),
  );
}

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function captureElement(element) {
  await waitForImages(element);
  return html2canvas(element, {
    scale: CAPTURE_SCALE,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
    width: SHEET_WIDTH,
    height: SHEET_HEIGHT,
  });
}

function canvasToJpegBytes(canvas, quality = 0.92) {
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function triggerDownload(bytes, filename, mime) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function pdfFileSlug(studentName, formNo = '') {
  const base = (studentName || formNo || 'Student').trim();
  return base.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'Student';
}

async function loadTemplate() {
  const templateUrl = `${import.meta.env.BASE_URL}forms/template.pdf`;
  const templateBytes = await fetch(templateUrl).then((response) => {
    if (!response.ok) throw new Error('The admission form PDF template could not be loaded.');
    return response.arrayBuffer();
  });
  return PDFDocument.load(templateBytes);
}

async function canvasesToPdfBytes(page1, page2) {
  const template = await loadTemplate();
  const filled = await PDFDocument.create();
  const canvases = [page1, page2];

  for (let index = 0; index < canvases.length; index += 1) {
    const sourcePage = template.getPage(index);
    const { width, height } = sourcePage.getSize();
    const jpeg = canvasToJpegBytes(canvases[index]);
    const image = await filled.embedJpg(jpeg);
    const page = filled.addPage([width, height]);
    page.drawImage(image, { x: 0, y: 0, width, height });
  }

  return filled.save();
}

async function renderFormCanvases(data) {
  await document.fonts.ready;

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:-14000px;top:0;z-index:-1;background:#fff;width:724px;';
  const mount1 = document.createElement('div');
  const mount2 = document.createElement('div');
  host.append(mount1, mount2);
  document.body.appendChild(host);

  let root1 = null;
  let root2 = null;

  try {
    root1 = createRoot(mount1);
    root2 = createRoot(mount2);
    root1.render(createElement(AdmissionSheet, { data }));
    root2.render(createElement(ResultSheet, { data }));
    await nextFrame();
    await document.fonts.ready;
    await waitForImages(host);

    const sheet1 = mount1.querySelector('.sheet');
    const sheet2 = mount2.querySelector('.sheet');
    if (!(sheet1 instanceof HTMLElement) || !(sheet2 instanceof HTMLElement)) {
      throw new Error('The form pages could not be rendered.');
    }

    const page1 = await captureElement(sheet1);
    const page2 = await captureElement(sheet2);
    return { page1, page2 };
  } finally {
    root1?.unmount();
    root2?.unmount();
    host.remove();
  }
}

export async function buildFormPdfBytes(data) {
  const { page1, page2 } = await renderFormCanvases(data);
  return canvasesToPdfBytes(page1, page2);
}

/** Download the same filled admission form shown in create / edit preview (2 pages). */
export async function downloadAdmissionFormPdf(data, studentMeta = {}) {
  const payload = withFeeSnapshot(data || {}, studentMeta);
  if (!payload.name && !payload.formNo && !payload.firstName) {
    throw new Error('Add at least a student name before downloading the form.');
  }
  const pdfBytes = await buildFormPdfBytes(payload);
  const slug = pdfFileSlug(payload.name || `${payload.firstName || ''} ${payload.surname || ''}`.trim(), payload.formNo);
  const formPart = payload.formNo ? `${payload.formNo}-` : '';
  const filename = `Admission-Form-${formPart}${slug}.pdf`;
  triggerDownload(pdfBytes, filename, 'application/pdf');
  return filename;
}

/** Ensure fee table has at least one useful row for the printed form. */
export function withFeeSnapshot(formData, student = {}) {
  const next = {
    ...formData,
    name: formData.name || [student.firstName, student.surname].filter(Boolean).join(' '),
    formNo: formData.formNo || student.formNo || '',
    std: formData.std || String(student.standard || ''),
    sem: formData.sem || String(student.sem || ''),
    fees: Array.isArray(formData.fees) ? formData.fees.map((r) => ({ ...r })) : formData.fees,
  };

  const hasFeeRow = (next.fees || []).some((r) => r.fees || r.paid || r.pending || r.sem);
  if (!hasFeeRow) {
    const total = student.totalFee ?? student.baseFee;
    const paid = student.totalPaid ?? 0;
    const pending = student.remainingFee;
    if (total != null) {
      next.fees = [
        {
          sem: String(student.sem || next.sem || '1'),
          fees: String(total),
          paid: String(paid ?? 0),
          pending: String(pending ?? Math.max(0, Number(total) - Number(paid || 0))),
          signDate: '',
        },
        { sem: '', fees: '', paid: '', pending: '', signDate: '' },
        { sem: '', fees: '', paid: '', pending: '', signDate: '' },
        { sem: '', fees: '', paid: '', pending: '', signDate: '' },
      ];
    }
  }
  return next;
}

export async function downloadBulkFormPdfZip(rows, onProgress) {
  if (!rows.length) throw new Error('No students to export.');

  const zip = new JSZip();
  const usedNames = new Map();

  for (let index = 0; index < rows.length; index += 1) {
    const data = rows[index].data;
    const label = data.name || data.formNo || `Student ${index + 1}`;
    onProgress?.({ current: index + 1, total: rows.length, label });

    const pdfBytes = await buildFormPdfBytes(data);
    let slug = pdfFileSlug(data.name, data.formNo);
    const count = (usedNames.get(slug) || 0) + 1;
    usedNames.set(slug, count);
    if (count > 1) slug = `${slug}-${count}`;

    const formPart = data.formNo ? `${data.formNo}-` : '';
    zip.file(`Admission-Form-${formPart}${slug}.pdf`, pdfBytes);
  }

  const zipBytes = await zip.generateAsync({ type: 'uint8array' });
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `Admission-Forms-Bulk-${stamp}.zip`;
  triggerDownload(zipBytes, filename, 'application/zip');
  return filename;
}
