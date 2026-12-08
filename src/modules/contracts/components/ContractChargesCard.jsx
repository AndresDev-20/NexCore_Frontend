import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getContractSummary } from '../../../api/contracts.api';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatMoney } from '../../../utils/format';
import { SERVICE_CYCLES, isZero } from '../contract-labels';

/**
 * Cobros del contrato (finance.read): lo facturado, cobrado, pendiente y
 * vencido de los cobros de sus servicios (emitidos), los borradores por
 * emitir y su MRR. Las cifras vienen calculadas del backend.
 */
export function ContractChargesCard({ contractId, clientId, refreshKey }) {
  const key = `${contractId}|${refreshKey}`;
  const [state, setState] = useState({ key: null, data: null });

  useEffect(() => {
    let active = true;
    getContractSummary(contractId)
      .then((data) => active && setState({ key, data }))
      .catch(() => active && setState({ key, data: null }));
    return () => {
      active = false;
    };
  }, [contractId, key]);

  const loading = state.key !== key;
  const { data } = state;
  const base = data?.baseCurrency;

  return (
    <Card title="Cobros del contrato" subtitle={base ? `De sus servicios recurrentes, en ${base} a la tasa de emisión` : undefined}>
      {loading ? (
        <Skeleton height="140px" />
      ) : !data ? (
        <p className="ctr-empty">No se pudo cargar el resumen de cobros.</p>
      ) : (
        <>
          <dl className="ctr-money">
            <div>
              <dt>Facturado</dt>
              <dd>{formatMoney(data.invoiced.total, base)}</dd>
              <small>
                {data.invoiced.documents === 1 ? '1 cuenta emitida' : `${data.invoiced.documents} cuentas emitidas`} · sin IVA {formatMoney(data.invoiced.subtotal, base)}
              </small>
            </div>
            <div>
              <dt>Cobrado</dt>
              <dd>{formatMoney(data.invoiced.paid, base)}</dd>
            </div>
            <div className={isZero(data.invoiced.overdue) ? undefined : 'ctr-money__danger'}>
              <dt>Por cobrar</dt>
              <dd>{formatMoney(data.invoiced.balance, base)}</dd>
              {!isZero(data.invoiced.overdue) && <small>Vencido {formatMoney(data.invoiced.overdue, base)}</small>}
            </div>
            {data.drafts.map((d) => (
              <div key={d.currencyCode}>
                <dt>Borradores por emitir</dt>
                <dd>{formatMoney(d.total, d.currencyCode)}</dd>
                <small>{d.documents === 1 ? '1 cobro generado sin emitir' : `${d.documents} cobros generados sin emitir`}</small>
              </div>
            ))}
            {data.mrr.map((m) => (
              <div key={m.currencyCode}>
                <dt>MRR del contrato</dt>
                <dd>{formatMoney(m.mrr, m.currencyCode)}</dd>
                <small>Al mes, sin IVA</small>
              </div>
            ))}
          </dl>
          {data.services.length > 0 && (
            <p className="ctr-note">
              <Info aria-hidden="true" />
              {data.services
                .map((s) => `${s.name}: ${formatMoney(s.invoiced, s.currencyCode)} facturado${SERVICE_CYCLES[s.billingCycle] ? ` (${SERVICE_CYCLES[s.billingCycle].label.toLowerCase()})` : ''}`)
                .join(' · ')}
            </p>
          )}
          <p className="ctr-note">
            <Info aria-hidden="true" />
            <span>
              Los costos y la rentabilidad se ven en el proyecto del contrato. <Link to={`/finance/receivables?clientId=${clientId}`}>Ver cuentas por cobrar del cliente</Link>
            </span>
          </p>
        </>
      )}
    </Card>
  );
}
