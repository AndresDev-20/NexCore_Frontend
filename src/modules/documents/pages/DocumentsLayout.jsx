import { Outlet, useLocation } from 'react-router-dom';
import '../Documents.css';

/** Módulo Documentos: encabezado y contenido (lista o detalle). */
export function DocumentsLayout() {
  const { pathname } = useLocation();
  return (
    <div className="dcm-page">
      <header className="dcm-page__header">
        <h2 className="dcm-page__title">Documentos</h2>
        <p className="dcm-page__subtitle">Contratos, cotizaciones, facturas, actas y documentación de Nexoon, guardados de forma privada y con sus versiones.</p>
      </header>
      <div className="dcm-page__content" key={pathname}>
        <Outlet />
      </div>
    </div>
  );
}
