import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff, RefreshCw } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext.jsx';
import PageHeader, { Page } from '../components/common/PageHeader.jsx';
import { EmptyState, ErrorState, LoadingState, Spinner } from '../components/common/States.jsx';
import NotificationItem from '../components/notifications/NotificationItem.jsx';

export default function Notifications() {
  const navigate = useNavigate();
  const { notifications, loading, ready, error, refresh } = useNotifications();
  const refreshed = useRef(false);

  // Fresh pull once when opening the page (stable refresh — no loop)
  useEffect(() => {
    if (refreshed.current) return;
    refreshed.current = true;
    refresh();
  }, [refresh]);

  const open = (n) => {
    if (!n.studentId) return;
    const qs = new URLSearchParams({ tab: 'notes' });
    if (n.noteId) qs.set('noteId', n.noteId);
    navigate(`/students/${n.studentId}?${qs.toString()}`);
  };

  const showInitialLoader = !ready && loading && !notifications.length;

  return (
    <Page>
      <PageHeader
        title="Notifications"
        subtitle="Unresolved reminders that are due."
        actions={
          <button type="button" className="btn-secondary" onClick={refresh} disabled={loading}>
            {loading ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} Refresh
          </button>
        }
      />
      <div className="card overflow-hidden">
        {showInitialLoader ? (
          <LoadingState label="Loading notifications…" />
        ) : error && !notifications.length ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : !notifications.length ? (
          <EmptyState icon={BellOff} title="You're all caught up" description="No reminders are due right now." />
        ) : (
          <ul className={`divide-y divide-line ${loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
            {notifications.map((n) => (
              <NotificationItem key={n.id} item={n} onClick={() => open(n)} />
            ))}
          </ul>
        )}
      </div>
    </Page>
  );
}
