import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { useAuth } from '../../../hooks/useAuth';
import { FINANCE_TABS } from '../finance-tabs';
import '../Finance.css';
import '../FinanceOperations.css';

/** Módulo Finanzas: encabezado, pestañas según permisos y contenido. */
export function FinanceLayout() {
  const { pathname } = useLocation();
  const { can } = useAuth();
  const tabs = FINANCE_TABS.filter((tab) => can(tab.permission));

  return (
    <div className="finance-page">
      <header className="finance-page__header">
        <h2 className="finance-page__title">Finanzas</h2>
        <p className="finance-page__subtitle">Lo facturado, lo recibido, lo que se debe y dónde está el dinero de Nexoon.</p>
      </header>

      {tabs.length > 1 && (
        <Tabs label="Secciones de Finanzas" items={tabs.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))} />
      )}

      <div className="finance-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
