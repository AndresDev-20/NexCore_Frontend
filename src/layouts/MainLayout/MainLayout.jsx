import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useMatches } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import './MainLayout.css';
import { ActivityBar } from './ActivityBar';

const COLLAPSED_KEY = 'nexcore-sidebar-collapsed';

function readCollapsed() {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Estructura principal: sidebar + header + contenido.
 * - Escritorio (≥ 1024px): sidebar fijo que se puede colapsar (se recuerda).
 * - Tablet/móvil: sidebar como panel deslizante con fondo oscuro.
 */
export function MainLayout() {
  const location = useLocation();
  const matches = useMatches();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  const current = matches.at(-1)?.handle ?? {};
  const title = current.title ?? 'NexCore';

  useEffect(() => {
    document.title = title === 'NexCore' ? 'NexCore' : `${title} · NexCore`;
  }, [title]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, String(next));
      } catch {
        /* sin almacenamiento: funciona igual en esta sesión */
      }
      return next;
    });
  }, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  // En móvil: cerrar con Escape y bloquear el scroll del fondo mientras el menú está abierto.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const shellClasses = [
    'app-shell',
    collapsed && 'app-shell--collapsed',
    mobileOpen && 'app-shell--menu-open',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={shellClasses}>
      <a className="app-shell__skip-link" href="#main-content">
        Saltar al contenido
      </a>

      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onToggleCollapsed={toggleCollapsed}
        onNavigate={closeMobile}
      />

      <div className="app-shell__backdrop" onClick={closeMobile} aria-hidden="true" />

      <div className="app-shell__main">
        <Header
          title={title}
          section={current.section}
          mobileOpen={mobileOpen}
          onOpenMenu={() => setMobileOpen(true)}
        />
        <ActivityBar />

        <main id="main-content" className="app-shell__content" tabIndex={-1}>
          {/* La clave fuerza la animación de entrada en cada cambio de página. */}
          <div key={location.pathname} className="app-shell__page">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
