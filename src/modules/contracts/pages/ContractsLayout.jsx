import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { CONTRACT_TABS } from '../contract-tabs';
import '../Contracts.css';

/** Módulo Contratos: encabezado, pestañas según permisos y contenido. */
export function ContractsLayout() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const tabs = CONTRACT_TABS.filter((tab) => can(tab.permission));

  return (
    <div className="contracts-page">
      <header className="contracts-page__header">
        <h2 className="contracts-page__title">Contratos</h2>
        <p className="contracts-page__subtitle">Lo pactado con cada cliente, lo que se cobra cada mes y lo que está por renovarse.</p>
      </header>

      <Tabs label="Secciones de Contratos" items={tabs.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))} />

      <div className="contracts-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
