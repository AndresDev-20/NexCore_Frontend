import { Outlet, useLocation } from 'react-router-dom';
import { Tabs } from '../../../components/Tabs/Tabs';
import { CLIENTS_TABS } from '../clients-tabs';
import '../Clients.css';

/** Módulo Clientes y CRM: encabezado, pestañas (Clientes · Embudo · Agenda) y contenido. */
export function ClientsLayout() {
  const { pathname } = useLocation();

  return (
    <div className="crm-page">
      <header className="crm-page__header">
        <h2 className="crm-page__title">Clientes y CRM</h2>
        <p className="crm-page__subtitle">Clientes, prospectos y el seguimiento comercial de Nexoon.</p>
      </header>

      {CLIENTS_TABS.length > 1 && (
        <Tabs
          label="Secciones del CRM"
          items={CLIENTS_TABS.map((tab) => ({ to: tab.to, label: tab.label, icon: tab.icon, end: tab.end }))}
        />
      )}

      <div className="crm-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
