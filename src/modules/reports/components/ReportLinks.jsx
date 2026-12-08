import { BarChart3, ChevronRight } from 'lucide-react';
import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../../components/Card/Card';
import { reportIcon } from '../report-labels';
import { useReportCatalog } from '../useReportCatalog';
import './ReportLinks.css';

/** URL del reporte con sus filtros (los vacíos no se incluyen). */
function reportUrl(key, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString();
  return `/reports/${key}${query ? `?${query}` : ''}`;
}

/**
 * Accesos a Reportes ya filtrados desde otro módulo (Fase 28, tarea 28.5).
 * Solo aparecen los reportes que el usuario puede abrir según el catálogo del
 * servidor; si no puede abrir ninguno, no se dibuja nada.
 *
 * links: [{ key, label, params }] · variant: 'card' (fichas) | 'inline' (listas)
 */
export function ReportLinks({ links, variant = 'inline', title = 'Ver en Reportes' }) {
  const catalog = useReportCatalog();
  const visible = catalog ? links.filter((l) => catalog.has(l.key)) : [];
  if (!visible.length) return null;

  const items = (
    <ul className={`rpt-links rpt-links--${variant}`}>
      {visible.map((link) => (
        <li key={`${link.key}-${link.label}`}>
          <Link to={reportUrl(link.key, link.params)} className="rpt-links__item">
            {createElement(reportIcon(link.key), { 'aria-hidden': true, className: 'rpt-links__icon' })}
            <span>{link.label}</span>
            <ChevronRight aria-hidden="true" className="rpt-links__chevron" />
          </Link>
        </li>
      ))}
    </ul>
  );

  if (variant === 'card') return <Card title={title}>{items}</Card>;
  return (
    <nav className="rpt-links__bar" aria-label={title}>
      <span className="rpt-links__label">
        <BarChart3 aria-hidden="true" /> {title}:
      </span>
      {items}
    </nav>
  );
}
