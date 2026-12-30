import { formatStandard } from './helpers.js';

export const batchLabel = (batch) => (!batch || batch === 'none' ? 'No batch' : `Batch ${batch}`);
export const groupLabel = (standard, batch) => `${formatStandard(standard)} · ${batchLabel(batch)}`;

const titleCase = (value) =>
  String(value || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');

/** Same order as the attendance register: Surname FirstName FatherName. */
export const studentName = (s) => [s.surname, s.firstName, s.fatherName].map(titleCase).filter(Boolean).join(' ') || '—';

export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isMonth = (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v || '');

const asUtc = (v) => new Date(`${v}T00:00:00Z`);

export function formatDay(v, opts = { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) {
  return isDate(v) ? asUtc(v).toLocaleDateString('en-IN', { ...opts, timeZone: 'UTC' }) : '—';
}

export function formatMonth(v) {
  return isMonth(v) ? asUtc(`${v}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—';
}

export function shiftDay(v, days) {
  const d = asUtc(v);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function shiftMonth(v, months) {
  const d = asUtc(`${v}-01`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 7);
}

export function sheetPath({ date, standard, batch }) {
  return `/attendance/sheet?${new URLSearchParams({ date, standard, batch }).toString()}`;
}

export function monthlyPath({ month, standard, batch } = {}) {
  const q = new URLSearchParams({ tab: 'records' });
  if (month) q.set('month', month);
  if (standard) q.set('standard', standard);
  if (batch) q.set('batch', batch);
  return `/attendance?${q.toString()}`;
}
