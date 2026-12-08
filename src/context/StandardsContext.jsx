import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import settingsService from '../services/settingsService.js';
import { useAuth } from './AuthContext.jsx';
import { DEFAULT_STD_OPTIONS, compareStandardsWithOrder, formatStandard } from '../utils/helpers.js';

const StandardsContext = createContext(null);

export function StandardsProvider({ children }) {
  const { user } = useAuth();
  const [standards, setStandards] = useState(DEFAULT_STD_OPTIONS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!user) {
      setStandards(DEFAULT_STD_OPTIONS);
      setError('');
      return DEFAULT_STD_OPTIONS;
    }
    setLoading(true);
    setError('');
    try {
      const list = await settingsService.getStandards();
      const next = Array.isArray(list) && list.length ? list : DEFAULT_STD_OPTIONS;
      setStandards(next);
      return next;
    } catch (err) {
      setError(err?.message || 'Could not load standards');
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setStandards(DEFAULT_STD_OPTIONS);
      setError('');
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    settingsService
      .getStandards()
      .then((list) => {
        if (cancelled) return;
        setStandards(Array.isArray(list) && list.length ? list : DEFAULT_STD_OPTIONS);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Could not load standards');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const value = useMemo(
    () => ({
      standards,
      loading,
      error,
      reload,
      formatStandard,
      compareStandards: (a, b) => compareStandardsWithOrder(a, b, standards),
      setStandards,
    }),
    [standards, loading, error, reload],
  );

  return <StandardsContext.Provider value={value}>{children}</StandardsContext.Provider>;
}

export function useStandards() {
  const ctx = useContext(StandardsContext);
  if (!ctx) throw new Error('useStandards must be used within StandardsProvider');
  return ctx;
}
