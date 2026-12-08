import { useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.api';
import { refreshSession, setAccessToken, setSessionExpiredHandler } from '../api/http';
import { AuthContext } from './auth-context';

/**
 * Sesión del usuario en el frontend.
 *
 * Al abrir la app intenta recuperar la sesión con la cookie (POST /auth/refresh):
 * así un recargo de página no obliga a iniciar sesión otra vez, sin guardar
 * tokens en localStorage.
 *
 * Los permisos sirven para OCULTAR opciones; quien decide es el backend.
 */
export function AuthProvider({ children }) {
  // loggedOut: el usuario cerró sesión a propósito (no se recuerda la página en la que estaba).
  const [state, setState] = useState({ status: 'loading', user: null, reason: null, loggedOut: false });

  const applySession = useCallback((session) => {
    setAccessToken(session.accessToken);
    setState({ status: 'authenticated', user: session.user, reason: null, loggedOut: false });
  }, []);

  const clearSession = useCallback((reason = null, { loggedOut = false } = {}) => {
    setAccessToken(null);
    setState({ status: 'anonymous', user: null, reason, loggedOut });
  }, []);

  // Recuperar la sesión al cargar la app.
  useEffect(() => {
    let cancelled = false;
    refreshSession()
      .then((session) => {
        if (!cancelled) applySession(session);
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [applySession, clearSession]);

  // Si el cliente HTTP no logra renovar la sesión, volver al login con un aviso.
  useEffect(() => {
    setSessionExpiredHandler((error) => {
      clearSession(error?.message || 'Tu sesión terminó. Inicia sesión de nuevo.');
    });
    return () => setSessionExpiredHandler(() => {});
  }, [clearSession]);

  const login = useCallback(
    async (identifier, password) => {
      const session = await authApi.login(identifier, password);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession(null, { loggedOut: true });
    }
  }, [clearSession]);

  const changePassword = useCallback(
    async (currentPassword, newPassword) => {
      const session = await authApi.changePassword(currentPassword, newPassword);
      applySession(session);
      return session.user;
    },
    [applySession]
  );

  /** El login ya mostró el aviso de "sesión finalizada": no repetirlo. */
  const clearReason = useCallback(() => {
    setState((current) => (current.reason ? { ...current, reason: null } : current));
  }, []);

  const value = useMemo(() => {
    const permissions = new Set(state.user?.permissions ?? []);
    return {
      ...state,
      isAuthenticated: state.status === 'authenticated',
      login,
      logout,
      changePassword,
      clearReason,
      /**
       * ¿Tiene este permiso?
       * - null/undefined → no requiere permiso
       * - 'finance.read' → ese permiso
       * - ['a', 'b']     → al menos uno de la lista
       */
      can: (key) => {
        if (!key) return true;
        if (Array.isArray(key)) return key.some((item) => permissions.has(item));
        return permissions.has(key);
      },
      canAny: (...keys) => keys.some((key) => permissions.has(key)),
    };
  }, [state, login, logout, changePassword, clearReason]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
