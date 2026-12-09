import { CalendarClock, Gift, HandCoins, Repeat, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listProjectSales } from '../../../api/project-sales.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { paidPercent } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { SALE_STATUSES } from '../project-labels';
import './SellProject.css';

/**
 * Ventas del proyecto (Fase 32): a quién se vendió, por cuánto (descuento o
 * regalo), cuánto ha pagado cada cliente y su próxima cuota. Ver exige
 * projects.financial; vender, projects.sell.
 */
export function ProjectSalesCard({ project, canSell, refreshKey, onSell, onOpen }) {
  const [state, setState] = useState({ key: null, rows: [], error: null });
  const key = `${project.id}|${refreshKey}`;

  useEffect(() => {
    let active = true;
    listProjectSales({ projectId: project.id, limit: 50 })
      .then(({ rows }) => active && setState({ key, rows, error: null }))
      .catch((error) => active && setState({ key, rows: [], error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [project.id, key]);

  const loading = state.key !== key;
  const active = state.rows.filter((s) => s.status !== 'cancelled');

  return (
    <Card
      id="ventas"
      title="Ventas"
      subtitle={loading ? 'Cargando…' : active.length === 1 ? '1 cliente lo compró' : active.length ? `${active.length} clientes lo compraron` : 'Aún no se ha vendido'}
      actions={
        canSell && (
          <Button size="sm" icon={HandCoins} onClick={onSell}>
            Vender proyecto
          </Button>
        )
      }
    >
      {loading ? (
        <div className="sale-list">
          <Skeleton height="72px" radius="12px" />
          <Skeleton height="72px" radius="12px" />
        </div>
      ) : state.error ? (
        <p className="project-cell__none">{state.error}</p>
      ) : state.rows.length === 0 ? (
        <div className="sale-empty">
          <ShoppingBag aria-hidden="true" />
          <p>Véndelo a uno o varios clientes: a cada uno le das su precio (el de lista, con descuento o de regalo), su plan de pagos y su mensualidad.</p>
        </div>
      ) : (
        <ul className="sale-list">
          {state.rows.map((sale, index) => {
            const percent = sale.isGift ? 100 : paidPercent(sale.payments.paid, sale.agreedPrice);
            const status = SALE_STATUSES[sale.status];
            return (
              <li key={sale.id} style={{ '--i': index }}>
                <button type="button" className={`sale-item sale-item--${sale.status}`} onClick={() => onOpen(sale)}>
                  <span className="sale-item__top">
                    <span className="sale-item__client">{sale.client?.name}</span>
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                  </span>
                  <span className="sale-item__price">
                    {sale.isGift ? (
                      <span className="sale-item__gift">
                        <Gift aria-hidden="true" /> Regalo
                      </span>
                    ) : (
                      <strong className="tabular-nums">{formatMoney(sale.agreedPrice, sale.currencyCode)}</strong>
                    )}
                    {sale.discount?.percent && <span className="sale-item__discount">−{sale.discount.percent.replace('.', ',')} %</span>}
                    <span className="sale-item__code">{sale.code}</span>
                  </span>
                  {!sale.isGift && (
                    <span className="sale-item__progress" aria-label={`Pagado ${percent} %`}>
                      <span style={{ '--progress': `${percent}%` }} />
                    </span>
                  )}
                  <span className="sale-item__meta">
                    {!sale.isGift && (
                      <span className="tabular-nums">
                        Pagado {formatMoney(sale.payments.paid, sale.currencyCode)} · Debe {formatMoney(sale.payments.balance, sale.currencyCode)}
                      </span>
                    )}
                    {sale.payments.nextDueDate && sale.status !== 'cancelled' && (
                      <span>
                        <CalendarClock aria-hidden="true" /> Próxima cuota {formatDateOnly(sale.payments.nextDueDate)}
                      </span>
                    )}
                    {sale.contract && (
                      <span>
                        <Repeat aria-hidden="true" /> Mensualidad {sale.contract.code}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
