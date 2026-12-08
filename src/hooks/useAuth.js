import { useContext } from 'react';
import { AuthContext } from '../contexts/auth-context';

/** { status, user, isAuthenticated, reason, login, logout, changePassword, clearReason, can, canAny } */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return context;
}
