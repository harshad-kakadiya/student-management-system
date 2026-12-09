import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { AdmissionSheet, ResultSheet, preloadFormFonts } from '../components/students/sheets.jsx';

/**
 * Admission-form PDF.
 *
 * The live preview (AdmissionSheet / ResultSheet) is rendered once in a hidden host, then:
 *   - the printed form image is embedded as-is (sharp, untouched), and
 *   - every field value + the photo is drawn on a transparent high-DPI canvas using the exact
 *     positions / font sizes the browser computed for the preview.
 * html2canvas is intentionally NOT used: it mis-positions (and clips) text for fonts with tall
 * metrics such as Noto Sans Gujarati, which cut the lower half of every value in the PDF.
 */

const SHEET_WIDTH = 724;
const SHEET_HEIGHT = 1024;
const OVERLAY_SCALE = 4;

const bgBytesCache = new Map();

function nextFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

function settle(ms = 60) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForImages(root) {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (image) =>
        new Promise((resolve) => {
          if (image.complete && image.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          image.onload = done;
          image.onerror = done;
          setTimeout(done, 10000);
        }),
    ),
  );
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

function drawPhoto(ctx, img, origin) {
  if (!(img instanceof HTMLImageElement) || !img.naturalWidth) return;
  const r = img.getBoundingClientRect();
  const x = r.left - origin.left;
  const y = r.top - origin.top;
  const w = r.width;
  const h = r.height;
  if (!w || !h) return;

  const radius = parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0;
  // object-fit: cover; object-position: center top  (same as .photo-slot in the preview)
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = 0;

  ctx.save();
  roundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}

const segmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

/** Text of a wrapped element, split into the exact lines the browser laid out. */
function wrappedLines(el, boxTop, lineHeight) {
  const node = el.firstChild;
  if (!node || node.nodeType !== Node.TEXT_NODE) return [(el.textContent || '').trim()];

  const str = node.nodeValue || '';
  const parts = segmenter
    ? Array.from(segmenter.segment(str), (s) => ({ i: s.index, t: s.segment }))
    : Array.from(str).map((ch, i) => ({ i, t: ch }));

  const range = document.createRange();
  const lines = [];
  parts.forEach((part) => {
    range.setStart(node, part.i);
    range.setEnd(node, part.i + part.t.length);
    const rect = range.getClientRects()[0];
    let index = lines.length ? lines.length - 1 : 0;
    if (rect && rect.height) {
      const center = rect.top + rect.height / 2;
      index = Math.max(0, Math.floor((center - boxTop) / lineHeight));
    }
    lines[index] = (lines[index] || '') + part.t;
  });
  return Array.from(lines, (l) => (l || '').trim());
}

async function drawInk(ctx, el, origin) {
  const text = (el.textContent || '').trim();
  if (!text) return;

  const cs = getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize) || 14;
  const font = `${cs.fontWeight} ${fontSize}px ${cs.fontFamily}`;
  try {
    await document.fonts.load(font, text);
  } catch {
    /* fall back to whatever is available */
  }

  ctx.font = font;
  ctx.fillStyle = cs.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.direction = 'ltr';

  const metrics = ctx.measureText('Hg\u0A85');
  const ascent = metrics.fontBoundingBoxAscent ?? fontSize * 0.9;
  const descent = metrics.fontBoundingBoxDescent ?? fontSize * 0.25;

  const r = el.getBoundingClientRect();
  const box = { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };

  let lineHeight = parseFloat(cs.lineHeight);
  if (!Number.isFinite(lineHeight)) lineHeight = fontSize * 1.2;

  const isWrap = el.classList.contains('ink-wrap');
  const isCell = el.classList.contains('ink-cell');
  const align = isCell ? 'center' : cs.textAlign;

  const lines = isWrap ? wrappedLines(el, r.top, lineHeight) : [text];
  const blockHeight = lines.length * lineHeight;
  const top = isCell ? box.y + (box.h - blockHeight) / 2 : box.y;

  lines.forEach((line, index) => {
    if (!line) return;
    const width = ctx.measureText(line).width;
    let x = box.x;
    if (align === 'center') x = box.x + (box.w - width) / 2;
    else if (align === 'right' || align === 'end') x = box.x + box.w - width;
    // CSS centers the glyph box inside the line box: baseline = top + (lh - (A + D)) / 2 + A
    const baseline = top + index * lineHeight + (lineHeight - (ascent + descent)) / 2 + ascent;
    ctx.fillText(line, x, baseline);
  });
}

/** Transparent overlay (photo + all field values) for one rendered sheet. */
async function renderOverlay(sheet) {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_WIDTH * OVERLAY_SCALE;
  canvas.height = SHEET_HEIGHT * OVERLAY_SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not prepare the PDF canvas.');
  ctx.scale(OVERLAY_SCALE, OVERLAY_SCALE);

  const origin = sheet.getBoundingClientRect();
  sheet.querySelectorAll('img.photo-slot').forEach((img) => drawPhoto(ctx, img, origin));

  const inks = Array.from(sheet.querySelectorAll('.ink'));
  for (const el of inks) {
    // eslint-disable-next-line no-await-in-loop
    await drawInk(ctx, el, origin);
  }
  return canvas;
}

async function fetchBackground(sheet) {
  const img = sheet.querySelector('img.sheet-bg');
  if (!(img instanceof HTMLImageElement) || !img.src) return null;
  if (!bgBytesCache.has(img.src)) {
    const res = await fetch(img.src);
    if (!res.ok) return null;
    bgBytesCache.set(img.src, new Uint8Array(await res.arrayBuffer()));
  }
  return bgBytesCache.get(img.src);
}

/** Render both pages in a hidden host and return { bg, overlay } for each (shared by PDF + tests). */
export async function renderFormLayers(data) {
  await preloadFormFonts();
  await document.fonts.ready;

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = [
    'position:fixed',
    `left:-${SHEET_WIDTH + 120}px`,
    'top:0',
    `width:${SHEET_WIDTH}px`,
    'background:#ffffff',
    'pointer-events:none',
    'z-index:-1',
  ].join(';');

  const mounts = [0, 1].map(() => {
    const mount = document.createElement('div');
    mount.style.cssText = `width:${SHEET_WIDTH}px;height:${SHEET_HEIGHT}px;position:relative;`;
    host.appendChild(mount);
    return mount;
  });
  document.body.appendChild(host);

  const roots = mounts.map((mount) => createRoot(mount));
  try {
    flushSync(() => roots[0].render(createElement(AdmissionSheet, { data })));
    flushSync(() => roots[1].render(createElement(ResultSheet, { data })));

    await nextFrame();
    await waitForImages(host);
    await preloadFormFonts();
    await document.fonts.ready;
    await settle(80);
    await nextFrame();

    const layers = [];
    for (const mount of mounts) {
      const sheet = mount.querySelector('.sheet');
      if (!(sheet instanceof HTMLElement)) throw new Error('The form pages could not be rendered.');
      // eslint-disable-next-line no-await-in-loop
      const overlay = await renderOverlay(sheet);
      // eslint-disable-next-line no-await-in-loop
      const bg = await fetchBackground(sheet);
      layers.push({ bg, overlay });
    }
    return layers;
  } finally {
    roots.forEach((root) => root.unmount());
    host.remove();
  }
}

async function canvasToPngBytes(canvas) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the PDF image.'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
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

async function embedBackground(pdf, bytes) {
  if (!bytes) return null;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  return isPng ? pdf.embedPng(bytes) : pdf.embedJpg(bytes);
}

export async function buildFormPdfBytes(data) {
  const [template, layers] = await Promise.all([loadTemplate(), renderFormLayers(data)]);
  const pdf = await PDFDocument.create();

  for (let index = 0; index < layers.length; index += 1) {
    const { bg, overlay } = layers[index];
    const { width, height } = template.getPage(Math.min(index, template.getPageCount() - 1)).getSize();
    const page = pdf.addPage([width, height]);

    // eslint-disable-next-line no-await-in-loop
    const bgImage = await embedBackground(pdf, bg);
    if (bgImage) page.drawImage(bgImage, { x: 0, y: 0, width, height });

    // eslint-disable-next-line no-await-in-loop
    const overlayImage = await pdf.embedPng(await canvasToPngBytes(overlay));
    page.drawImage(overlayImage, { x: 0, y: 0, width, height });
  }

  return pdf.save({ useObjectStreams: false });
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

/** Empty admission form (same 2-page design, no student details filled). */
export async function downloadBlankAdmissionFormPdf(emptyForm) {
  const data = emptyForm && typeof emptyForm === 'object' ? emptyForm : {};
  const pdfBytes = await buildFormPdfBytes(data);
  const filename = 'Admission-Form-Blank.pdf';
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

    // eslint-disable-next-line no-await-in-loop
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
