import { ArrowRight, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProjectFinanceSummary } from '../../../api/finance.api';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatMoney, formatNumber, formatPercent } from '../../../utils/format';
import { isNegative, isZero } from '../finance-labels';
import './FinanceSnapshot.css';

/**
 * Rentabilidad gerencial del proyecto (solo con finance.read): lo facturado
 * frente a sus costos directos, su parte de los servidores (según el reparto
 * de la fecha de cada factura) y el costo de las horas del equipo, sin IVA, en
 * moneda base. Las cifras vienen
 * calculadas del servidor; la barra es solo visual.
 */
export function ProjectFinanceCard({ projectId, refreshKey }) {
  const [state, setState] = useState({ key: null, summary: null });
  const key = `${projectId}|${refreshKey}`;

  useEffect(() => {
    let active = true;
    getProjectFinanceSummary(projectId)
      .then((summary) => active && setState({ key, summary }))
      .catch(() => active && setState({ key, summary: null }));
    return () => {
      active = false;
    };
  }, [projectId, key]);

  const loading = state.key !== key;
  const { summary } = state;
  const base = summary?.baseCurrency;
  const hasData = summary && (summary.invoiced.documents > 0 || summary.costs.documents > 0 || summary.serverCosts.servers.length > 0 || summary.laborCosts.entries > 0);
  // Proporción de costos sobre lo facturado para la barra (0–100); solo visual.
  const costsShare = summary?.marginRatio !== null && summary?.marginRatio !== undefined ? Math.min(100, Math.max(0, Math.round((1 - Number(summary.marginRatio)) * 100))) : 100;

  return (
    <Card title="Costos y rentabilidad" subtitle={base ? `En ${base}, sin IVA: utilidad = lo cobrado − lo pagado` : undefined}>
      {loading ? (
        <Skeleton height="120px" radius="10px" />
      ) : !summary ? (
        <p className="finance-snapshot__note">No se pudo cargar la rentabilidad.</p>
      ) : !hasData ? (
        <p className="finance-snapshot__note">Aún no hay cuentas por cobrar, costos ni horas asociados a este proyecto.</p>
      ) : (
        <div className="finance-snapshot">
          <dl className="finance-snapshot__figures">
            <div className="finance-snapshot__figure">
              <dt>Cobrado</dt>
              <dd className="tabular-nums">{formatMoney(summary.collected ?? '0', base)}</dd>
              <small>Facturado {formatMoney(summary.invoiced.subtotal, base)}</small>
            </div>
            <div className="finance-snapshot__figure">
              <dt>Costos directos pagados</dt>
              <dd className="tabular-nums">{formatMoney(summary.paidCosts?.direct ?? '0', base)}</dd>
              <small>Causado {formatMoney(summary.costs.subtotal, base)}</small>
            </div>
            <div className="finance-snapshot__figure">
              <dt>Parte de servidores pagada</dt>
              <dd className="tabular-nums">{formatMoney(summary.paidCosts?.servers ?? '0', base)}</dd>
              <small>
                {summary.serverCosts.servers.length
                  ? `Causado: ${summary.serverCosts.servers.map((s) => `${s.name} ${formatMoney(s.subtotal, base)}`).join(' · ')}`
                  : 'Ningún servidor le asigna costo'}
              </small>
            </div>
            <div className="finance-snapshot__figure">
              <dt>Horas del equipo</dt>
              <dd className="tabular-nums">{formatMoney(summary.laborCosts.subtotal, base)}</dd>
              <small>
                {summary.laborCosts.entries ? `${formatNumber(summary.laborCosts.hours, { maximumFractionDigits: 2 })} h registradas` : 'Sin horas registradas'}
                {summary.laborCosts.minutesWithoutCost > 0 && ' · algunas sin costo por hora'}
              </small>
            </div>
            <div className="finance-snapshot__figure">
              <dt>Costos totales</dt>
              <dd className="tabular-nums">{formatMoney(summary.totalCosts, base)}</dd>
            </div>
            <div className={`finance-snapshot__figure finance-snapshot__figure--wide ${isNegative(summary.margin) ? 'finance-snapshot__figure--danger' : 'finance-snapshot__figure--success'}`}>
              <dt>Utilidad</dt>
              <dd className="tabular-nums">
                {formatMoney(summary.margin, base)}
                {summary.marginRatio !== null && <small> · {formatPercent(Number(summary.marginRatio) * 100)} de lo cobrado</small>}
              </dd>
            </div>
          </dl>

          {summary.marginRatio !== null && (
            <div className="finance-snapshot__bar" role="img" aria-label={`Costos ${costsShare} % de lo cobrado`}>
              <span className="finance-snapshot__bar-costs" style={{ width: `${costsShare}%` }} />
              <span className="finance-snapshot__bar-margin" style={{ width: `${100 - costsShare}%` }} />
            </div>
          )}

          {!isZero(summary.invoiced.balance) && (
            <p className="finance-snapshot__note">
              Por cobrar {formatMoney(summary.invoiced.balance, base)}
              {!isZero(summary.invoiced.overdue) && ` (vencido ${formatMoney(summary.invoiced.overdue, base)})`}.
            </p>
          )}

          <p className="finance-snapshot__note">
            <Info aria-hidden="true" width={12} height={12} /> La parte de servidores sale del reparto vigente en la fecha de cada factura. Las horas usan el costo por hora vigente al registrarlas.
          </p>

          <div className="finance-snapshot__links">
            <Link to={`/finance/receivables?projectId=${projectId}`}>
              Facturación <ArrowRight aria-hidden="true" />
            </Link>
            <Link to={`/finance/payables?projectId=${projectId}`}>
              Costos <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
