import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as authService from '../services/authService.js';
import { setUnauthorizedHandler } from '../services/api.js';

const AuthContext = createContext(null);
const AUTH_SYNC_KEY = 'pos-auth-sync';

function broadcastAuthChange() {
  try {
    localStorage.setItem(AUTH_SYNC_KEY, String(Date.now()));
  } catch {
    /* ignore storage errors */
  }
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);

  const applySession = useCallback((data) => {
    setUser(data.user);
    setBusiness(data.business);
  }, []);

  const clearSession = useCallback(() => {
    setUser(null);
  }, []);

  const syncSession = useCallback(async () => {
    try {
      const data = await authService.fetchMe();
      applySession(data);
    } catch {
      clearSession();
    }
  }, [applySession, clearSession]);

  // Restore session on first load.
  useEffect(() => {
    let active = true;
    authService
      .fetchMe()
      .then((data) => active && applySession(data))
      .catch(() => active && clearSession())
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [applySession, clearSession]);

  // Keep all tabs in the same browser profile in sync when someone signs in or out in another tab.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === AUTH_SYNC_KEY) {
        syncSession();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [syncSession]);

  // Any 401 from a protected API call means the session ended.
  useEffect(() => {
    setUnauthorizedHandler((message) => {
      clearSession();
      navigate('/login', { replace: true, state: { notice: message || 'Your session has expired. Please sign in again.' } });
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate]);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    applySession(data);
    broadcastAuthChange();
    return data.user;
  }, [applySession]);

  const setup = useCallback(async (payload) => {
    const data = await authService.setupAdmin(payload);
    applySession(data);
    broadcastAuthChange();
    return data.user;
  }, [applySession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearSession();
      broadcastAuthChange();
      navigate('/login', { replace: true });
    }
  }, [clearSession, navigate]);

  const updateBusiness = useCallback((nextBusiness) => {
    setBusiness((prev) => ({ ...(prev || {}), ...nextBusiness }));
  }, []);

  const value = useMemo(
    () => ({ user, business, loading, isAdmin: user?.role === 'ADMIN', login, setup, logout, updateBusiness }),
    [user, business, loading, login, setup, logout, updateBusiness]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
