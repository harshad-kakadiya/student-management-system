/**
 * Semester-wise fee ledger, derived from the student's closed terms + current term + payments.
 *
 * Rule used everywhere (and shown to the admin): a payment always settles the OLDEST unpaid amount
 * first. So when a student carries Sem 1 dues into Sem 2, the first Sem 2 payments clear the Sem 1
 * dues, and only then Sem 2's own fee. This mirrors the server's totals exactly (the sum of the
 * pending amounts always equals `remainingFee`), it only explains where each rupee went.
 */
import { formatStandard } from './helpers.js';

const cents = (n) => Math.round((Number(n) || 0) * 100);
const rupees = (c) => c / 100;
const keyOf = (year, std, sem) => `${year}|${std}|${sem}`;

const byAddOrder = (a, b) => {
  const da = new Date(a.date || a.createdAt || 0).getTime();
  const db = new Date(b.date || b.createdAt || 0).getTime();
  if (da !== db) return da - db;
  const ca = new Date(a.createdAt || 0).getTime();
  const cb = new Date(b.createdAt || 0).getTime();
  if (ca !== cb) return ca - cb;
  return String(a.id || '').localeCompare(String(b.id || ''));
};

export function buildLedger(student, payments = []) {
  const closed = (student.terms || []).map((t) => ({
    key: keyOf(t.academicYear, t.standard, t.sem),
    year: t.academicYear,
    std: t.standard,
    sem: t.sem,
    base: cents(t.baseFee),
    discount: cents(t.discount),
    note: t.discountNote || '',
    carriedIn: cents(t.carriedIn),
    current: false,
  }));
  const current = student.academicYear
    ? [
        {
          key: keyOf(student.academicYear, student.standard, student.sem),
          year: student.academicYear,
          std: student.standard,
          sem: student.sem,
          base: cents(student.baseFee),
          discount: cents(student.discount),
          note: student.discountNote || '',
          carriedIn: cents(student.carriedIn),
          current: true,
        },
      ]
    : [];

  const terms = [...closed, ...current].map((t, index) => ({
    ...t,
    index,
    own: t.base - t.discount, // this semester's own fee after discount (before anything carried in)
    payments: [],
    paid: 0,
    clearedOlder: 0, // paid in this semester towards older semesters' dues
    clearedLater: 0, // this semester's dues that were paid in later semesters
    waived: 0, // dues waived because the discount was bigger than this semester's fee
    olderLeftAtEnd: 0,
    ownLeftAtEnd: 0,
    pendingEnd: 0,
    ownLeftNow: 0,
  }));
  if (!terms.length) return { terms: [], total: { fee: 0, discount: 0, paid: 0, remaining: 0 } };

  const byKey = new Map(terms.map((t) => [t.key, t]));
  const currentTerm = terms[terms.length - 1];
  for (const p of payments) {
    const term = (p.termKey && byKey.get(p.termKey)) || currentTerm;
    term.payments.push(p);
  }

  const queue = []; // unpaid amounts, oldest first
  for (const t of terms) {
    if (t.own > 0) {
      queue.push({ index: t.index, left: t.own });
    } else if (t.own < 0) {
      let waive = -t.own;
      for (const q of queue) {
        if (waive <= 0) break;
        const x = Math.min(q.left, waive);
        q.left -= x;
        waive -= x;
        terms[q.index].waived += x;
      }
    }

    t.payments.sort(byAddOrder);
    t.payments = t.payments.map((p) => {
      let rest = cents(p.amount);
      const parts = [];
      for (const q of queue) {
        if (rest <= 0) break;
        if (q.left <= 0) continue;
        const x = Math.min(q.left, rest);
        q.left -= x;
        rest -= x;
        parts.push({ index: q.index, amount: rupees(x) });
        if (q.index === t.index) continue;
        t.clearedOlder += x;
        terms[q.index].clearedLater += x;
      }
      t.paid += cents(p.amount);
      return { ...p, parts };
    });

    t.olderLeftAtEnd = queue.filter((q) => q.index < t.index).reduce((s, q) => s + q.left, 0);
    t.ownLeftAtEnd = queue.filter((q) => q.index === t.index).reduce((s, q) => s + q.left, 0);
    t.pendingEnd = t.olderLeftAtEnd + t.ownLeftAtEnd;
  }
  for (const q of queue) terms[q.index].ownLeftNow = q.left;

  const out = terms.map((t) => ({
    key: t.key,
    index: t.index,
    year: t.year,
    std: t.std,
    sem: t.sem,
    current: t.current,
    base: rupees(t.base),
    discount: rupees(t.discount),
    note: t.note,
    own: rupees(Math.max(0, t.own)),
    carriedIn: rupees(t.carriedIn),
    payable: rupees(Math.max(0, t.carriedIn + t.own)),
    paid: rupees(t.paid),
    clearedOlder: rupees(t.clearedOlder),
    clearedLater: rupees(t.clearedLater),
    waived: rupees(t.waived),
    olderLeftAtEnd: rupees(t.olderLeftAtEnd),
    ownLeftAtEnd: rupees(t.ownLeftAtEnd),
    pendingEnd: rupees(t.pendingEnd),
    ownLeftNow: rupees(t.ownLeftNow),
    payments: t.payments,
  }));

  return {
    terms: out,
    total: {
      fee: out.reduce((s, t) => s + t.own, 0),
      discount: out.reduce((s, t) => s + t.discount, 0),
      paid: out.reduce((s, t) => s + t.paid, 0),
      remaining: out[out.length - 1].pendingEnd,
    },
  };
}

export const termTitle = (t) => `${formatStandard(t.std)} · Sem ${t.sem}`;
