import { Building2, Coins, FolderKanban, Info, ScrollText, Server } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getInfrastructureCosts } from '../../../api/infrastructure.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { compareDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { PERIOD_PRESETS, periodRange } from '../../finance/finance-period';
import { ASSET_STATUSES, isZero, priceText } from '../infrastructure-labels';
import { ReportLinks } from '../../reports/components/ReportLinks';

const ServerCostBars = lazy(() => import('../components/InfrastructureCharts').then((m) => ({ default: m.ServerCostBars })));

const MAX_DAYS = 731;

/**
 * Costos de infraestructura (infrastructure.financial): lo REAL (cuentas por
 * pagar de cada servidor, repartido con el prorrateo de su fecha) frente a lo
 * CONTRATADO (precio registrado llevado a mensual, por moneda y sin convertir).
 */
export function CostsPage() {
  const { user: me, can } = useAuth();
  const canReadFinance = can('finance.read');
  const today = todayIn(me.company?.timezone);

  const [preset, setPreset] = useState('year');
  const [custom, setCustom] = useState(() => periodRange('month', today));
  const range = useMemo(() => (preset === 'custom' ? custom : periodRange(preset, today)), [preset, custom, today]);
  const rangeError =
    !range.dateFrom || !range.dateTo
      ? 'Elige las dos fechas'
      : range.dateFrom > range.dateTo
        ? 'La fecha inicial no puede ser posterior a la final'
        : (Date.parse(range.dateTo) - Date.parse(range.dateFrom)) / 86_400_000 > MAX_DAYS
          ? 'El período máximo es de dos años'
          : null;

  const requestKey = `${range.dateFrom}|${range.dateTo}`;
  const [state, setState] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    if (rangeError) return undefined;
    let active = true;
    getInfrastructureCosts(range)
      .then((data) => active && setState({ key: requestKey, data, error: null }))
      .catch((error) => active && setState({ key: requestKey, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [range, rangeError, requestKey]);

  const loading = !rangeError && state.key !== requestKey;
  const { data } = state;
  const base = data?.baseCurrency ?? 'COP';
  const money = (value) => formatMoney(value, base);
  const withCost = (data?.servers ?? []).filter((s) => compareDecimal(s.real.subtotal, '0') > 0);
  const contractedBase = data?.contractedMonthly.find((c) => c.currencyCode === base);
  const otherCurrencies = (data?.contractedMonthly ?? []).filter((c) => c.currencyCode !== base);
  const notEstimated = data ? data.notEstimated.servers + data.notEstimated.domains + data.notEstimated.services : 0;

  const columns = [
    {
      key: 'name',
      header: 'Servidor',
      render: (server) => (
        <span className="infra-cell">
          <Link to={`/infrastructure/servers/${server.id}`} className="infra-cell__main infra-cell__link">
            {server.name}
          </Link>
          {server.status !== 'active' && (
            <span>
              <Badge tone={ASSET_STATUSES[server.status].tone}>{ASSET_STATUSES[server.status].label}</Badge>
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'contracted',
      header: 'Contratado',
      render: (server) =>
        server.contracted ? (
          <span className="infra-cell">
            <span className="tabular-nums">{priceText(server.contracted, formatMoney)}</span>
            {server.contracted.monthlyEstimate && server.contracted.billingCycle !== 'monthly' && (
              <span className="infra-cell__meta tabular-nums">≈ {formatMoney(server.contracted.monthlyEstimate, server.contracted.currencyCode)} /mes</span>
            )}
          </span>
        ) : (
          <span className="infra-cell__none">Sin registrar</span>
        ),
    },
    {
      key: 'real',
      header: 'Real en el período',
      align: 'right',
      render: (server) => (
        <span className="infra-cell infra-cell--end">
          <span className="tabular-nums">{isZero(server.real.subtotal) ? <span className="infra-cell__none">—</span> : money(server.real.subtotal)}</span>
          <span className="infra-cell__meta">{server.real.documents === 1 ? '1 factura' : `${server.real.documents} facturas`}</span>
        </span>
      ),
    },
    {
      key: 'allocated',
      header: 'A proyectos',
      align: 'right',
      render: (server) => <span className="tabular-nums">{isZero(server.real.allocatedToProjects) ? <span className="infra-cell__none">—</span> : money(server.real.allocatedToProjects)}</span>,
    },
    {
      key: 'general',
      header: 'General',
      align: 'right',
      render: (server) => <span className="tabular-nums">{isZero(server.real.general) ? <span className="infra-cell__none">—</span> : money(server.real.general)}</span>,
    },
  ];

  const contractedColumns = [
    { key: 'currencyCode', header: 'Moneda', render: (row) => <strong>{row.currencyCode}</strong> },
    { key: 'servers', header: 'Servidores', align: 'right', render: (row) => <span className="tabular-nums">{formatMoney(row.servers, row.currencyCode)}</span> },
    { key: 'domains', header: 'Dominios', align: 'right', render: (row) => <span className="tabular-nums">{formatMoney(row.domains, row.currencyCode)}</span> },
    { key: 'services', header: 'Servicios', align: 'right', render: (row) => <span className="tabular-nums">{formatMoney(row.services, row.currencyCode)}</span> },
    { key: 'total', header: 'Total al mes', align: 'right', render: (row) => <strong className="tabular-nums">{formatMoney(row.total, row.currencyCode)}</strong> },
  ];

  return (
    <>
      <div className="infra-toolbar infra-toolbar--period">
        <div className="infra-toolbar__views">
          <Segmented label="Período" options={PERIOD_PRESETS} value={preset} onChange={setPreset} />
        </div>
        {preset === 'custom' ? (
          <div className="infra-toolbar__dates">
            <Input type="date" label="Desde" value={custom.dateFrom} max={today} onChange={(e) => setCustom((c) => ({ ...c, dateFrom: e.target.value }))} error={rangeError ?? undefined} />
            <Input type="date" label="Hasta" value={custom.dateTo} onChange={(e) => setCustom((c) => ({ ...c, dateTo: e.target.value }))} />
          </div>
        ) : (
          <span className="infra-toolbar__range">
            {formatDateOnly(range.dateFrom)} – {formatDateOnly(range.dateTo)}
          </span>
        )}
      </div>

      {!rangeError && (
        <ReportLinks
          links={[
            { key: 'infrastructure-costs', label: 'Costos por servidor', params: range },
            { key: 'infrastructure-costs', label: 'Costos por proyecto', params: { ...range, groupBy: 'project' } },
          ]}
        />
      )}

      {state.error && (
        <Alert tone="danger" title="No se pudieron cargar los costos">
          {state.error}
        </Alert>
      )}

      <div className="infra-kpis">
        <KpiCard
          label="Costo real"
          value={data ? money(data.totals.real) : '—'}
          icon={Coins}
          loading={loading}
          hint={data ? `${data.totals.documents === 1 ? '1 factura' : `${data.totals.documents} facturas`} de servidores, sin IVA` : undefined}
        />
        <KpiCard label="Asignado a proyectos" value={data ? money(data.totals.allocatedToProjects) : '—'} icon={FolderKanban} tone="success" loading={loading} hint="Según el reparto de la fecha de cada factura" />
        <KpiCard label="Costo general de Nexoon" value={data ? money(data.totals.general) : '—'} icon={Building2} tone="neutral" loading={loading} hint="Lo que no se repartió a ningún proyecto" />
        <KpiCard
          label="Contratado al mes"
          value={contractedBase ? money(contractedBase.total) : data ? money('0') : '—'}
          icon={ScrollText}
          tone="warning"
          loading={loading}
          hint={
            otherCurrencies.length
              ? `Más ${otherCurrencies.map((c) => formatMoney(c.total, c.currencyCode)).join(' y ')} (estimación vigente)`
              : 'Estimación según los precios registrados'
          }
        />
      </div>

      <Card title="Real frente a contratado" subtitle="Lo real son las facturas recibidas; lo contratado, el precio del plan llevado a mensual." flush>
        {loading ? (
          <div className="infra-chart__loading">
            <Skeleton height="200px" />
          </div>
        ) : (
          withCost.length > 0 && (
            <Suspense fallback={<div className="infra-chart__loading"><Skeleton height="200px" /></div>}>
              <ServerCostBars rows={withCost} currency={base} />
            </Suspense>
          )
        )}
        <DataTable
          caption="Costos por servidor"
          columns={columns}
          rows={data?.servers ?? []}
          loading={loading}
          skeletonRows={3}
          empty={{ icon: Server, title: 'No hay servidores en uso ni con facturas en el período' }}
        />
      </Card>

      <Card title="Contratado al mes, por moneda" subtitle="Servidores, dominios y servicios vigentes con precio registrado. No se convierte entre monedas." flush>
        <DataTable
          caption="Contratado mensual por moneda"
          rowKey="currencyCode"
          columns={contractedColumns}
          rows={data?.contractedMonthly ?? []}
          loading={loading}
          skeletonRows={2}
          empty={{ icon: ScrollText, title: 'No hay precios contratados registrados' }}
        />
        {notEstimated > 0 && (
          <p className="infra-note">
            <Info aria-hidden="true" />
            {notEstimated === 1 ? '1 elemento tiene' : `${notEstimated} elementos tienen`} periodicidad "Otra" y no se incluye en la estimación mensual.
          </p>
        )}
      </Card>

      <p className="infra-note">
        <Info aria-hidden="true" />
        Para que un costo aparezca como real, registra la factura del proveedor en Finanzas › Por pagar e impútala al servidor.
        {canReadFinance && (
          <>
            {' '}
            <Link to="/finance/payables">Ir a cuentas por pagar</Link>
          </>
        )}
      </p>
    </>
  );
}
