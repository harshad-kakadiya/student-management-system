import { LogOut, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import useFetch from '../../hooks/useFetch.js';
import authService from '../../services/authService.js';
import { ErrorState, LoadingState } from '../common/States.jsx';
import { formatDate, initials } from '../../utils/helpers.js';

export default function ProfileTab() {
  const { logout } = useAuth();
  const { data: admin, loading, error, reload } = useFetch(() => authService.me(), []);

  return (
    <div className="card overflow-hidden">
      {loading && !admin ? (
        <LoadingState label="Loading profile…" />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <>
          <div className="flex items-center gap-5 border-b border-line bg-navy px-6 py-7 text-white">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-xl font-bold text-gold ring-1 ring-gold/40">
              {initials(...(admin?.name || admin?.email || 'A').split(' ').slice(0, 2))}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold">{admin?.name || 'Administrator'}</h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-300">
                <ShieldCheck className="h-4 w-4 text-gold" /> {admin?.role || 'Admin'}
              </p>
            </div>
          </div>
          <dl className="grid gap-6 p-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Name</dt>
              <dd className="mt-1 text-sm font-medium">{admin?.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Email</dt>
              <dd className="mt-1 flex items-center gap-2 break-all text-sm font-medium">
                <Mail className="h-4 w-4 shrink-0 text-ink-muted" /> {admin?.email || '—'}
              </dd>
            </div>
            {admin?.createdAt && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Member since</dt>
                <dd className="mt-1 text-sm font-medium">{formatDate(admin.createdAt)}</dd>
              </div>
            )}
          </dl>
          <div className="border-t border-line bg-canvas px-6 py-4">
            <button type="button" className="btn-secondary" onClick={logout}>
              <LogOut className="h-4 w-4" /> Log out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
