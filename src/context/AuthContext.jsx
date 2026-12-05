import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import authService from '../services/authService.js';
import { clearToken, getToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(() => getToken());
  const [initializing, setInitializing] = useState(Boolean(getToken()));

  // Restore session on first load
  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setInitializing(false);
      return undefined;
    }
    authService
      .me()
      .then((me) => !cancelled && setUser(me))
      .catch(() => {
        if (cancelled) return;
        clearToken();
        setTokenState(null);
        setUser(null);
      })
      .finally(() => !cancelled && setInitializing(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const { token: t, user: u } = await authService.login(credentials);
    setTokenState(t);
    if (u) {
      setUser(u);
    } else {
      setUser(await authService.me());
    }
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setTokenState(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await authService.me();
    setUser(me);
    return me;
  }, []);

  const value = useMemo(
    () => ({ user, token, isAuthenticated: Boolean(token), initializing, login, logout, refreshUser }),
    [user, token, initializing, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
