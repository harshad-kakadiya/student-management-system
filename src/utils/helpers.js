import { API_ORIGIN } from '../services/api.js';

/** Unwrap `{ success, data }` envelopes as well as bare payloads. */
export function unwrap(response) {
  const body = response?.data;
  if (body && typeof body === 'object' && !Array.isArray(body) && 'data' in body && body.data !== undefined) {
    return body.data;
  }
  return body;
}

/** Pull an array out of many common list shapes. */
export function pickList(payload, keys = []) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  for (const key of [...keys, 'items', 'results', 'data', 'rows']) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data) {
    const d = error.response.data;
    if (typeof d === 'string' && d.length < 200) return d;
    if (d.message) return d.message;
    if (d.error) return typeof d.error === 'string' ? d.error : d.error.message || fallback;
  }
  if (error?.code === 'ERR_NETWORK') return 'Cannot reach the server. Check that the API is running.';
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  return error?.message || fallback;
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export function formatCurrency(value) {
  const n = Number(value);
  return inr.format(Number.isFinite(n) ? n : 0);
}

export function formatDate(value, withTime = false) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayInput = () => toDateInput(new Date());

/** Resolve an uploaded-file path coming from the API into an absolute URL. */
export function assetUrl(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  return `${API_ORIGIN}${path.startsWith('/') ? '' : '/'}${path}`;
}

export const getId = (obj) => obj?._id ?? obj?.id;

export function initials(...parts) {
  return (
    parts
      .filter(Boolean)
      .map((p) => String(p).trim()[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?'
  );
}

export const FEE_STATUSES = ['Paid', 'Pending'];

export function computeFeeStatus(total, paid) {
  const t = Number(total) || 0;
  const p = Number(paid) || 0;
  if (p >= t) return 'Paid';
  return 'Pending';
}

/** Make a student record safe to render regardless of minor API naming differences. */
export function normalizeStudent(s = {}) {
  const totalFee = Number(s.totalFee ?? s.totalFees ?? 0) || 0;
  const paidFee = Number(s.paidFee ?? s.totalPaid ?? s.paidFees ?? 0) || 0;
  const remainingFee = Number(s.remainingFee ?? s.pendingFee ?? s.remainingFees ?? Math.max(0, totalFee - paidFee)) || 0;
  const firstName = s.firstName ?? '';
  const surname = s.surname ?? s.lastName ?? '';
  return {
    ...s,
    id: getId(s),
    firstName,
    surname,
    fullName: `${firstName} ${surname}`.trim() || s.name || '',
    standard: s.standard ?? s.std ?? '',
    totalFee,
    paidFee,
    remainingFee,
    feeStatus: s.feeStatus ?? computeFeeStatus(totalFee, paidFee),
    profileImage: s.profileImage ?? s.photo ?? s.image ?? '',
  };
}

export function debounceValue(fn, ms = 350) {
  let t;
  const wrapped = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.cancel = () => clearTimeout(t);
  return wrapped;
}

/** Seed / fallback order until Settings → Standards loads (and when offline). */
export const DEFAULT_STD_OPTIONS = ['JKG', 'SKG', '1', '2', '3', '4', '5', '6', '7', '8'];

/**
 * Display label: JKG/SKG stay as-is; everything else gets "Std "
 * ("4" → "Std 4", "4 E" → "Std 4 E", "E GSEB" → "Std E GSEB").
 */
export function formatStandard(std) {
  const s = String(std || '').trim();
  if (!s) return '';
  if (/^std\b/i.test(s)) return s.replace(/^std\b/i, 'Std');
  if (/^[A-Z]{2,8}$/i.test(s) && !/\s/.test(s)) return s.toUpperCase();
  return `Std ${s}`;
}

export function compareStandardsWithOrder(a, b, order = DEFAULT_STD_OPTIONS) {
  const list = order?.length ? order : DEFAULT_STD_OPTIONS;
  const ia = list.indexOf(String(a));
  const ib = list.indexOf(String(b));
  const sa = ia === -1 ? Number.MAX_SAFE_INTEGER : ia;
  const sb = ib === -1 ? Number.MAX_SAFE_INTEGER : ib;
  if (sa !== sb) return sa - sb;
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

/** Uses the default order. Prefer useStandards().compareStandards when live order matters. */
export function compareStandards(a, b) {
  return compareStandardsWithOrder(a, b, DEFAULT_STD_OPTIONS);
}

/** "2026-27|5|1" -> "Std 5 · Sem 1 · 2026-27" (or "JKG · Sem 1 · …") */
export function termLabel(key) {
  const [year, std, sem] = String(key || '').split('|');
  if (!std) return '—';
  return `${formatStandard(std)} · Sem ${sem} · ${year}`;
}

/** Fee Master / form amount string -> number or null. */
export function amountOrNull(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
