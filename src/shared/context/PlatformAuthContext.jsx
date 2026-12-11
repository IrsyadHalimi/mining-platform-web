import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { GATEWAY_URL, ssoGatewayLogin, ssoGatewayLogout } from '../api/createServiceClient';

const PlatformAuthContext = createContext(null);

export function PlatformAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const checkSession = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch(`${GATEWAY_URL}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (email, password) => {
    const data = await ssoGatewayLogin(email, password);
    setUser(data.user || null);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await ssoGatewayLogout();
    try {
      sessionStorage.clear();
    } catch {
      // Ignore
    }
    setUser(null);
  }, []);

  const permissionsSet = useMemo(() => new Set(user?.permissions || []), [user?.permissions]);

  const hasPermission = useCallback(
    (code) => permissionsSet.has(code) || permissionsSet.has('*'),
    [permissionsSet]
  );

  const value = useMemo(
    () => ({
      user,
      checking,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshSession: checkSession,
      hasPermission,
    }),
    [user, checking, login, logout, checkSession, hasPermission]
  );

  return <PlatformAuthContext.Provider value={value}>{children}</PlatformAuthContext.Provider>;
}

export function usePlatformAuth() {
  const ctx = useContext(PlatformAuthContext);
  if (!ctx) throw new Error('usePlatformAuth must be used inside PlatformAuthProvider');
  return ctx;
}
