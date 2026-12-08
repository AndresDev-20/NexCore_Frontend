import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { INFRASTRUCTURE_TABS } from '../infrastructure-tabs';
import '../Infrastructure.css';

/** Módulo Infraestructura: encabezado, pestañas según permisos y contenido. */
export function InfrastructureLayout() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const tabs = INFRASTRUCTURE_TABS.filter((tab) => can(tab.permission));

  return (
    <div className="infrastructure-page">
      <header className="infrastructure-page__header">
        <h2 className="infrastructure-page__title">Infraestructura</h2>
        <p className="infrastructure-page__subtitle">Servidores, dominios y servicios de Nexoon: qué se renueva, qué cuesta y a qué proyecto se reparte.</p>
      </header>

      <Tabs label="Secciones de Infraestructura" items={tabs.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))} />

      <div className="infrastructure-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
