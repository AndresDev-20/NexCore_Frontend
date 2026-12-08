import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SplashScreen } from '../components/SplashScreen/SplashScreen';
import { useAuth } from '../hooks/useAuth';
import { ForbiddenPage } from '../modules/system/pages/ForbiddenPage';

/**
 * Rutas que exigen sesión.
 * - Mientras se comprueba la sesión: pantalla de carga.
 * - Sin sesión: al login, recordando a dónde quería ir (salvo tras cerrar sesión).
 * - Con cambio de contraseña pendiente: a /change-password.
 */
export function RequireAuth() {
  const { status, user, loggedOut } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <SplashScreen />;
  if (status === 'anonymous') {
    // Tras un cierre de sesión voluntario no se recuerda la página: quien entre
    // después (quizá otro usuario) empieza en el inicio.
    const state = loggedOut ? undefined : { from: location.pathname + location.search };
    return <Navigate to="/login" replace state={state} />;
  }
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  return <Outlet />;
}

/** Login: si ya hay sesión, no tiene sentido mostrarlo. */
export function PublicOnly() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <SplashScreen />;
  if (status === 'authenticated') {
    if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
    return <Navigate to={location.state?.from ?? '/'} replace />;
  }
  return <Outlet />;
}

/** Cambio de contraseña obligatorio: solo con sesión y si está pendiente. */
export function RequirePasswordChange() {
  const { status, user } = useAuth();

  if (status === 'loading') return <SplashScreen />;
  if (status === 'anonymous') return <Navigate to="/login" replace />;
  if (!user.mustChangePassword) return <Navigate to="/" replace />;
  return <Outlet />;
}

/**
 * Página que exige un permiso. Sin él muestra 403 dentro del layout, sin
 * redirigir (así la URL indica a qué se intentó entrar).
 * Es solo experiencia de usuario: el backend vuelve a validar cada endpoint.
 */
export function RequirePermission({ permission, children }) {
  const { can } = useAuth();
  if (!can(permission)) return <ForbiddenPage />;
  return children;
}
