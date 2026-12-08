import { BellRing, ChevronRight } from 'lucide-react';
import { formatDate, formatStandard } from '../../utils/helpers.js';

export default function NotificationItem({ item, onClick }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full items-start gap-4 px-5 py-4 text-left transition hover:bg-canvas focus:outline-none focus-visible:bg-canvas"
      >
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-soft text-gold-dark">
          <BellRing className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm font-bold text-ink">{item.studentName}</p>
            {item.standard && <span className="badge bg-canvas-soft text-slate-600">{formatStandard(item.standard)}</span>}
          </div>
          {item.title && <p className="mt-0.5 text-sm font-medium text-ink">{item.title}</p>}
          <p className="mt-0.5 line-clamp-2 text-sm text-ink-muted">{item.content || 'Reminder due'}</p>
          <p className="mt-1.5 text-xs font-medium text-gold-dark">Due {formatDate(item.reminderDate)}</p>
        </div>
        <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-ink" />
      </button>
    </li>
  );
}
