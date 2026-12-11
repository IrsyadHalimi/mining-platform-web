import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePlatformAuth } from '@shared/context/PlatformAuthContext';

/**
 * Creates a lightweight per-module AuthProvider + useAuth hook bridged directly
 * to the Unified Platform SSO session, hydrating module-specific profile fields
 * (such as assigned_storage_id & local RBAC permissions) from `/svc/<slug>/api/v1/auth/me`.
 */
export function createModuleAuth(client, clearPersistedAppState) {
  const ModuleAuthContext = createContext(null);

  function AuthProvider({ children }) {
    const platform = usePlatformAuth();
    const [svcUser, setSvcUser] = useState(null);
    const [loadingSvc, setLoadingSvc] = useState(true);
    const [serviceOffline, setServiceOffline] = useState(false);

    const loadServiceMe = useCallback(async () => {
      if (!platform.isAuthenticated) {
        setSvcUser(null);
        setLoadingSvc(false);
        return;
      }
      setLoadingSvc(true);
      setServiceOffline(false);
      try {
        const me = await client.apiRequest('/auth/me');
        setSvcUser(me);
      } catch (err) {
        if (err?.status === 503 || err?.status === 502 || err?.status === 0) {
          setServiceOffline(true);
        }
        // Gracefully fall back to verified Platform SSO user claims
        setSvcUser(platform.user);
      } finally {
        setLoadingSvc(false);
      }
    }, [platform.isAuthenticated, platform.user]);

    useEffect(() => {
      loadServiceMe();
    }, [loadServiceMe]);

    const mergedUser = useMemo(() => {
      if (!platform.user && !svcUser) return null;
      const base = svcUser || platform.user;
      const mergedPerms = Array.from(
        new Set([...(platform.user?.permissions || []), ...(svcUser?.permissions || [])])
      );
      return { ...base, permissions: mergedPerms };
    }, [platform.user, svcUser]);

    const permissionsSet = useMemo(() => new Set(mergedUser?.permissions || []), [mergedUser?.permissions]);

    const hasPermission = useCallback(
      (code) => permissionsSet.has(code) || permissionsSet.has('*'),
      [permissionsSet]
    );

    const logout = useCallback(async () => {
      client.tokenStorage?.clear?.();
      clearPersistedAppState?.();
      await platform.logout();
    }, [platform]);

    const value = useMemo(
      () => ({
        user: mergedUser,
        initializing: platform.checking || loadingSvc,
        isAuthenticated: Boolean(mergedUser),
        serviceOffline,
        login: platform.login,
        logout,
        refreshMe: loadServiceMe,
        hasPermission,
      }),
      [mergedUser, platform.checking, loadingSvc, serviceOffline, platform.login, logout, loadServiceMe, hasPermission]
    );

    return <ModuleAuthContext.Provider value={value}>{children}</ModuleAuthContext.Provider>;
  }

  function useAuth() {
    const ctx = useContext(ModuleAuthContext);
    if (!ctx) throw new Error('useAuth must be used inside module AuthProvider');
    return ctx;
  }

  return { AuthProvider, useAuth };
}
