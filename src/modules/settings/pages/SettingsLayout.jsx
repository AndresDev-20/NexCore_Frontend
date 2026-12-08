import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { ForbiddenPage } from '../../system/pages/ForbiddenPage';
import { SETTINGS_TABS } from '../settings-tabs';
import './SettingsLayout.css';

/** Sección Configuración: encabezado, pestañas permitidas y contenido. */
export function SettingsLayout() {
  const { can } = useAuth();
  const { pathname } = useLocation();
  const tabs = SETTINGS_TABS.filter((tab) => can(tab.permission));

  if (tabs.length === 0) return <ForbiddenPage />;

  // /settings → primera pestaña permitida
  if (/\/settings\/?$/.test(pathname)) return <Navigate to={tabs[0].path} replace />;

  return (
    <div className="settings-page">
      <header className="settings-page__header">
        <h2 className="settings-page__title">Configuración</h2>
        <p className="settings-page__subtitle">
          Datos de la empresa, catálogos y preferencias que usan todos los módulos.
        </p>
      </header>

      <Tabs
        label="Secciones de configuración"
        items={tabs.map((tab) => ({ to: tab.path, label: tab.label, icon: tab.icon }))}
      />

      <div className="settings-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
