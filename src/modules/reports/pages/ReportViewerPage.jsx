import { ArrowLeft, FileSearch, RefreshCw } from 'lucide-react';
import { Suspense, createElement, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getReport, getReportLookups, listReports } from '../../../api/reports.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAsync } from '../../../hooks/useAsync';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime } from '../../../utils/format';
import { LoadError } from '../../settings/components/LoadState';
import { ExportButtons } from '../components/ExportButtons';
import { ReportFilters } from '../components/ReportFilters';
import { ReportTable } from '../components/ReportTable';
import { chartSpec } from '../report-charts';
import { FILTER_FIELDS, readFilters } from '../report-filters';
import { reportIcon } from '../report-labels';

/** Recharts en un fragmento aparte: la tabla no espera a las gráficas. */
const ReportChart = lazy(() => import('../components/ReportChart'));

/** «1 dic 2025 – 29 nov 2026» o «Corte a hoy, 4 dic 2026». */
function periodLabel(applied, today) {
  if (applied?.dateFrom && applied?.dateTo) return `${formatDateOnly(applied.dateFrom)} – ${formatDateOnly(applied.dateTo)}`;
  return `Corte a hoy, ${formatDateOnly(today)}`;
}

/** Mensajes de un 422 por filtro: { dateFrom: '…' }. */
function fieldErrors(error) {
  if (error?.status !== 422) return {};
  return Object.fromEntries((error.details ?? []).map((d) => [d.field, d.message]));
}

function TableLoading() {
  return (
    <Card aria-busy="true" aria-label="Cargando el reporte">
      <div className="rpt-loading">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} width="100%" height="22px" />
        ))}
      </div>
    </Card>
  );
}

/** Visor de un reporte del catálogo: filtros (en la URL), tabla, totales y notas. */
export function ReportViewerPage() {
  const { key } = useParams();
  const { user, can } = useAuth();
  const today = todayIn(user?.company?.timezone);
  const [searchParams, setSearchParams] = useSearchParams();

  const loadCatalog = useCallback(() => Promise.all([listReports(), getReportLookups()]), []);
  const catalog = useAsync(loadCatalog);
  const entry = catalog.data?.[0].find((r) => r.key === key) ?? null;
  const lookups = catalog.data?.[1] ?? null;

  const filters = useMemo(() => (entry ? readFilters(searchParams, entry) : {}), [searchParams, entry]);
  const requestKey = entry ? `${key}?${new URLSearchParams(filters).toString()}` : null;
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState({ data: null, error: null, key: null });

  useEffect(() => {
    if (!requestKey) return undefined;
    let active = true;
    getReport(key, filters)
      .then((data) => active && setState({ data, error: null, key: requestKey }))
      // Sin datos viejos debajo de filtros nuevos: si falla, la tabla se quita.
      .catch((error) => active && setState({ data: null, error, key: requestKey }));
    return () => {
      active = false;
    };
  }, [key, filters, requestKey, retry]);

  /** Cambia filtros en la URL (null quita el filtro). */
  const updateFilters = useCallback(
    (patch) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [field, value] of Object.entries(patch)) {
            if (!FILTER_FIELDS.includes(field)) continue;
            if (value === null || value === undefined || value === '') next.delete(field);
            else next.set(field, value);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );
  const resetFilters = () => setSearchParams(filters.groupBy ? { groupBy: filters.groupBy } : {}, { replace: true });

  if (catalog.loading) return <TableLoading />;
  if (catalog.error) return <LoadError error={catalog.error} onRetry={catalog.reload} />;
  if (!entry) {
    return (
      <Card>
        <EmptyState
          icon={FileSearch}
          title="Este reporte no existe o no tienes permiso para verlo"
          description="Revisa el catálogo de reportes disponibles para tu rol."
          action={
            <Link to="/reports" className="rpt-back">
              <ArrowLeft aria-hidden="true" /> Ver los reportes
            </Link>
          }
        />
      </Card>
    );
  }

  const { data, error } = state;
  const loading = state.key !== requestKey;
  const errors = fieldErrors(error);
  const generalError = error && error.status !== 422;

  return (
    <>
      <div className="rpt-viewer__head">
        <Link to="/reports" className="rpt-back">
          <ArrowLeft aria-hidden="true" /> Reportes
        </Link>
        <div className="rpt-viewer__title-row">
          <span className="rpt-card__icon" aria-hidden="true">
            {createElement(reportIcon(entry.key))}
          </span>
          <div className="rpt-viewer__heading">
            <h3 className="rpt-viewer__title">{entry.title}</h3>
            <p className="rpt-viewer__description">{entry.description}</p>
          </div>
          {can('reports.export') && (
            // Mientras carga o si los filtros no son válidos, no hay nada que exportar.
            <ExportButtons key={requestKey} reportKey={entry.key} filters={filters} disabled={state.key !== requestKey || Boolean(state.error)} />
          )}
        </div>
      </div>

      <ReportFilters
        key={entry.key}
        report={entry}
        filters={filters}
        lookups={lookups}
        today={today}
        errors={errors}
        onChange={updateFilters}
        onReset={resetFilters}
      />

      {error && error.status === 422 && !Object.keys(errors).some((f) => entry.filters.includes(f)) && (
        <Alert tone="warning" title="Revisa los filtros">
          {errorMessage(error)}
        </Alert>
      )}
      {generalError && (
        <Alert tone="danger" title="No se pudo cargar el reporte">
          {errorMessage(error)}{' '}
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => setRetry((n) => n + 1)}>
            Reintentar
          </Button>
        </Alert>
      )}

      {!data && loading && <TableLoading />}

      {data && (
        <div className={`rpt-viewer__body${loading ? ' rpt-viewer__body--loading' : ''}`}>
          <p className="rpt-viewer__meta">
            {periodLabel(data.appliedFilters, today)} · Importes en {data.baseCurrency}
            {' · '}Generado {formatDateTime(data.generatedAt)}
          </p>
          {data.rows.length > 0 && chartSpec(data) && (
            <Card>
              <Suspense fallback={<Skeleton width="100%" height="240px" radius="10px" />}>
                <ReportChart spec={chartSpec(data)} report={data} />
              </Suspense>
            </Card>
          )}
          {data.rows.length ? (
            <ReportTable key={requestKey} report={data} />
          ) : (
            <Card>
              <EmptyState icon={FileSearch} title="Sin datos para estos filtros" description="Prueba con otro período o quita algún filtro." />
            </Card>
          )}
          {data.notes.length > 0 && (
            <section className="rpt-notes" aria-label="Notas del reporte">
              <h4 className="rpt-notes__title">Cómo se calcula</h4>
              <ul className="rpt-notes__list">
                {data.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
