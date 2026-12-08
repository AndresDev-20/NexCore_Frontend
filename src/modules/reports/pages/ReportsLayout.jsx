import { Outlet, useLocation } from 'react-router-dom';
import '../Reports.css';

/** Módulo Reportes: encabezado y contenido (catálogo o visor). */
export function ReportsLayout() {
  const { pathname } = useLocation();
  return (
    <div className="reports-page">
      <header className="reports-page__header">
        <h2 className="reports-page__title">Reportes</h2>
        <p className="reports-page__subtitle">Cifras reales de la empresa, con filtros, listas para revisar y exportar.</p>
      </header>
      <div className="reports-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
