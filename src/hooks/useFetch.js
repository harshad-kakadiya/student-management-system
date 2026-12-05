import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../utils/helpers.js';

/**
 * Tiny data-fetching hook with loading / error / reload.
 * `fetcher` is re-invoked whenever `deps` change.
 * Stale responses (unmounted or superseded) are ignored.
 */
export default function useFetch(fetcher, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState('');
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const reqId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      reqId.current += 1; // invalidate in-flight request on unmount
    };
  }, []);

  const run = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    setError('');
    try {
      const result = await fetcherRef.current();
      if (mounted.current && id === reqId.current) setData(result);
      return result;
    } catch (e) {
      if (mounted.current && id === reqId.current) setError(getErrorMessage(e));
      return undefined;
    } finally {
      if (mounted.current && id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (immediate) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, loading, error, reload: run };
}
