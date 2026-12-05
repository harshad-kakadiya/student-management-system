import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import notificationService from '../services/notificationService.js';
import { getToken } from '../services/api.js';
import { getErrorMessage } from '../utils/helpers.js';
import { useAuth } from './AuthContext.jsx';

const NotificationContext = createContext(null);
const POLL_MS = 60_000;

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const initialLoaded = useRef(false);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!getToken()) return;
    if (!silent) setLoading(true);
    try {
      const result = await notificationService.list();
      setNotifications(result.notifications || []);
      setCount(result.count ?? result.notifications?.length ?? 0);
      setError('');
      initialLoaded.current = true;
      setReady(true);
    } catch (e) {
      setError(getErrorMessage(e, 'Could not load notifications.'));
      setReady(true);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  // Stable public API — must not change when loading/notifications update
  // (otherwise Notifications page useEffect([refresh]) loops forever).
  const refreshPublic = useCallback(() => refresh({ silent: false }), [refresh]);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setCount(0);
      setReady(false);
      initialLoaded.current = false;
      return undefined;
    }

    refresh({ silent: false });

    const tick = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      refresh({ silent: true });
    };

    const id = setInterval(tick, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && initialLoaded.current) {
        refresh({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, refresh]);

  const value = useMemo(
    () => ({
      notifications,
      count,
      loading,
      ready,
      error,
      refresh: refreshPublic,
    }),
    [notifications, count, loading, ready, error, refreshPublic],
  );
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used inside <NotificationProvider>');
  return ctx;
}
