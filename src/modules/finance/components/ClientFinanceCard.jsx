import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getClientFinanceSummary, listDocuments } from '../../../api/finance.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { isZero } from '../finance-labels';
import './FinanceSnapshot.css';

/**
 * Finanzas en la ficha del cliente (solo con finance.read): lo que debe, lo
 * vencido, lo facturado y cobrado, su saldo a favor y sus cuentas abiertas.
 * Todas las cifras vienen calculadas del servidor.
 */
export function ClientFinanceCard({ clientId, refreshKey }) {
  const [state, setState] = useState({ key: null, summary: null, open: [] });
  const key = `${clientId}|${refreshKey}`;

  useEffect(() => {
    let active = true;
    Promise.all([getClientFinanceSummary(clientId), listDocuments('receivable', { clientId, status: 'open', sort: 'dueDate', order: 'asc', limit: 5 })])
      .then(([summary, { rows }]) => active && setState({ key, summary, open: rows }))
      .catch(() => active && setState({ key, summary: null, open: [] }));
    return () => {
      active = false;
    };
  }, [clientId, key]);

  const loading = state.key !== key;
  const { summary, open } = state;
  const base = summary?.baseCurrency;
  const r = summary?.receivables;

  return (
    <Card title="Finanzas" subtitle={r ? `${r.openDocuments} cuenta${r.openDocuments === 1 ? '' : 's'} abierta${r.openDocuments === 1 ? '' : 's'}` : undefined}>
      {loading ? (
        <Skeleton height="120px" radius="10px" />
      ) : !summary ? (
        <p className="finance-snapshot__note">No se pudo cargar la información financiera.</p>
      ) : r.documents === 0 && summary.credit.length === 0 ? (
        <p className="finance-snapshot__note">Aún no tiene cuentas por cobrar emitidas.</p>
      ) : (
        <div className="finance-snapshot">
          <dl className="finance-snapshot__figures">
            <div className="finance-snapshot__figure">
              <dt>Por cobrar</dt>
              <dd className="tabular-nums">{formatMoney(r.balance, base)}</dd>
            </div>
            <div className={`finance-snapshot__figure${isZero(r.overdue) ? '' : ' finance-snapshot__figure--danger'}`}>
              <dt>Vencido</dt>
              <dd className="tabular-nums">{formatMoney(r.overdue, base)}</dd>
              {r.overdueDocuments > 0 && <small>{r.overdueDocuments} documento{r.overdueDocuments === 1 ? '' : 's'}</small>}
            </div>
            <div className="finance-snapshot__figure">
              <dt>Facturado</dt>
              <dd className="tabular-nums">{formatMoney(r.subtotal, base)}</dd>
              <small>sin IVA</small>
            </div>
            <div className="finance-snapshot__figure">
              <dt>Cobrado</dt>
              <dd className="tabular-nums">{formatMoney(r.paid, base)}</dd>
              <small>incluye retenciones</small>
            </div>
          </dl>

          {r.byCurrency.length > 1 && (
            <p className="finance-snapshot__note">
              Pendiente por moneda: {r.byCurrency.map((c) => formatMoney(c.balance, c.currencyCode)).join(' · ')}. Los totales están en {base} a la tasa de emisión.
            </p>
          )}

          {summary.credit.length > 0 && (
            <div className="finance-snapshot__chips">
              {summary.credit.map((c) => (
                <Badge key={c.currencyCode} tone="warning">
                  Saldo a favor {formatMoney(c.amount, c.currencyCode)}
                </Badge>
              ))}
            </div>
          )}

          {open.length > 0 && (
            <ul className="finance-snapshot__list">
              {open.map((doc) => (
                <li key={doc.id}>
                  <Link to={`/finance/receivables/${doc.id}`} className="finance-snapshot__item">
                    <span className="finance-snapshot__item-main">
                      <span className="finance-snapshot__code">{doc.code}</span>
                      <span className="finance-snapshot__concept">{doc.concept}</span>
                    </span>
                    <span className="finance-snapshot__item-main">
                      <span className={`finance-snapshot__amount tabular-nums${doc.isOverdue ? ' finance-snapshot__amount--danger' : ''}`}>{formatMoney(doc.balance, doc.currencyCode)}</span>
                      <span className="finance-snapshot__note">
                        {doc.isOverdue ? (
                          <>
                            <AlertTriangle aria-hidden="true" width={12} height={12} /> hace {doc.daysOverdue} días
                          </>
                        ) : (
                          `vence ${formatDateOnly(doc.dueDate)}`
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="finance-snapshot__links">
            <Link to={`/finance/receivables?clientId=${clientId}`}>
              Ver sus cuentas por cobrar <ArrowRight aria-hidden="true" />
            </Link>
            <Link to={`/finance/payments?clientId=${clientId}`}>
              Ver sus pagos <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </Card>
  );
}
