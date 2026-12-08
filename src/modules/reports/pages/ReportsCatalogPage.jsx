import { BarChart3, CalendarRange, Download, Layers } from 'lucide-react';
import { createElement, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { listReports } from '../../../api/reports.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAsync } from '../../../hooks/useAsync';
import { useAuth } from '../../../hooks/useAuth';
import { LoadError } from '../../settings/components/LoadState';
import { REPORT_CATEGORIES, groupByText, periodText, reportIcon } from '../report-labels';

function ReportCard({ report, canExport }) {
  const grouping = groupByText(report.groupBy);
  return (
    <Link to={`/reports/${report.key}`} className="rpt-card rpt-card--link" aria-label={`Abrir el reporte ${report.title}`}>
      <header className="rpt-card__header">
        <span className="rpt-card__icon" aria-hidden="true">
          {createElement(reportIcon(report.key))}
        </span>
        <h3 className="rpt-card__title">{report.title}</h3>
      </header>
      <p className="rpt-card__description">{report.description}</p>
      <ul className="rpt-card__facts">
        <li>
          <CalendarRange aria-hidden="true" />
          {periodText(report)}
        </li>
        {grouping && (
          <li>
            <Layers aria-hidden="true" />
            {grouping}
          </li>
        )}
        {canExport && (
          <li>
            <Download aria-hidden="true" />
            Excel y PDF
          </li>
        )}
      </ul>
    </Link>
  );
}

function CatalogLoading() {
  return (
    <div className="rpt-grid" aria-busy="true" aria-label="Cargando reportes">
      {Array.from({ length: 6 }, (_, i) => (
        <Card key={i}>
          <Skeleton width="60%" height="18px" />
          <Skeleton width="100%" height="36px" />
        </Card>
      ))}
    </div>
  );
}

/** Catálogo: los reportes que el usuario puede abrir, agrupados en financieros y operativos. */
export function ReportsCatalogPage() {
  const { can } = useAuth();
  const loader = useCallback(() => listReports(), []);
  const { data, error, loading, reload } = useAsync(loader);
  const canExport = can('reports.export');

  if (loading) return <CatalogLoading />;
  if (error) return <LoadError error={error} onRetry={reload} />;
  if (!data.length) {
    return (
      <Card>
        <EmptyState
          icon={BarChart3}
          title="No tienes reportes disponibles"
          description="Los reportes dependen de tus permisos (financieros, del equipo o de proyectos). Si necesitas alguno, pídele acceso a un administrador."
        />
      </Card>
    );
  }

  return (
    <>
      {REPORT_CATEGORIES.map((category) => {
        const reports = data.filter((r) => r.category === category.value);
        if (!reports.length) return null;
        return (
          <section key={category.value} className="rpt-section" aria-labelledby={`rpt-${category.value}`}>
            <div className="rpt-section__header">
              <h3 id={`rpt-${category.value}`} className="rpt-section__title">
                {category.label}
              </h3>
              <Badge tone="neutral">{reports.length}</Badge>
              <p className="rpt-section__description">{category.description}</p>
            </div>
            <div className="rpt-grid">
              {reports.map((report) => (
                <ReportCard key={report.key} report={report} canExport={canExport} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
