import { initials } from '../../utils/helpers.js';
import { assetUrl } from '../../utils/helpers.js';

const FEE_STYLES = {
  Paid: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  Pending: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200',
};

export function FeeStatusBadge({ status }) {
  // Legacy "Partially Paid" displays as Pending
  const label = status === 'Partially Paid' || status === 'Partial' ? 'Pending' : status;
  const style = FEE_STYLES[label] || 'bg-slate-100 text-slate-600 ring-1 ring-slate-200';
  return <span className={`badge ${style}`}>{label || '—'}</span>;
}

export function NoteStatusBadge({ resolved }) {
  return resolved ? (
    <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">Resolved</span>
  ) : (
    <span className="badge bg-gold-soft text-gold-dark ring-1 ring-gold-line">Pending</span>
  );
}

export function Avatar({ src, first, last, size = 'h-9 w-9', text = 'text-xs' }) {
  const url = assetUrl(src);
  return url ? (
    <img src={url} alt="" className={`${size} shrink-0 rounded-full border border-line object-cover object-top`} />
  ) : (
    <span className={`${size} ${text} flex shrink-0 items-center justify-center rounded-full bg-navy font-bold text-gold`}>
      {initials(first, last)}
    </span>
  );
}
