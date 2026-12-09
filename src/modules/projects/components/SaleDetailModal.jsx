import { Ban, CalendarPlus, CheckCircle2, Gift, Repeat } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { addSaleInstallments, cancelProjectSale, deliverProjectSale, getProjectSale } from '../../../api/project-sales.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { compareDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { SERVICE_CYCLES } from '../../contracts/contract-labels';
import { DOCUMENT_STATUSES } from '../../finance/finance-documents';
import { VoidReasonModal } from '../../finance/components/VoidReasonModal';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { SALE_STATUSES } from '../project-labels';
import { buildPlan } from '../sale-plan';
import './SellProject.css';

/**
 * Detalle de una venta (Fase 32): precio, lo pagado y lo pendiente, sus cuotas
 * (cuentas por cobrar), la mensualidad y las acciones: entregar, programar
 * las cuotas que falten y cancelar (anula lo pendiente, conserva lo pagado).
 */
export function SaleDetailModal({ saleId, onClose, onChanged }) {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const canSell = can('projects.sell');
  const [state, setState] = useState({ id: null, sale: null, error: null });
  const [cancelling, setCancelling] = useState(false);
  const [busy, setBusy] = useState(false);
  const [schedule, setSchedule] = useState({ count: '1', firstDate: today });

  useEffect(() => {
    if (!saleId) return undefined;
    let active = true;
    getProjectSale(saleId)
      .then((sale) => active && setState({ id: saleId, sale, error: null }))
      .catch((error) => active && setState({ id: saleId, sale: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [saleId]);

  const loading = Boolean(saleId) && state.id !== saleId;
  const sale = loading ? null : state.sale;
  const refresh = (updated) => {
    setState({ id: saleId, sale: null, error: null });
    getProjectSale(saleId).then((full) => setState({ id: saleId, sale: full, error: null }));
    onChanged?.(updated);
  };

  const run = async (work, success) => {
    setBusy(true);
    try {
      const updated = await work();
      toast.success(success(updated));
      refresh(updated);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo completar' });
    } finally {
      setBusy(false);
    }
  };

  const unscheduled = sale && !sale.isGift && compareDecimal(sale.payments.unscheduled, '0') > 0 ? sale.payments.unscheduled : null;
  const schedulePlan = unscheduled ? buildPlan({ total: unscheduled, saleDate: today, count: schedule.count, firstDate: schedule.firstDate }) : [];

  return (
    <>
      <Modal open={Boolean(saleId)} onClose={onClose} size="lg" title={sale ? `Venta ${sale.code}` : 'Venta'} description={sale ? `${sale.project?.name} → ${sale.client?.name}` : undefined}>
        {loading ? (
          <Skeleton height="260px" />
        ) : state.error ? (
          <Alert tone="danger" title="No se pudo cargar la venta">
            {state.error}
          </Alert>
        ) : sale ? (
          <div className="sale-detail">
            <div className="sale-detail__hero">
              <div>
                <Badge tone={SALE_STATUSES[sale.status].tone} dot>
                  {SALE_STATUSES[sale.status].label}
                </Badge>
                <p className="sale-detail__price">
                  {sale.isGift ? (
                    <>
                      <Gift aria-hidden="true" /> Regalo
                    </>
                  ) : (
                    formatMoney(sale.agreedPrice, sale.currencyCode)
                  )}
                </p>
                {sale.listPrice && (
                  <p className="sale-detail__list">
                    Precio de lista {formatMoney(sale.listPrice, sale.listCurrencyCode)}
                    {sale.discount?.percent && ` · descuento ${formatMoney(sale.discount.amount, sale.currencyCode)} (${sale.discount.percent.replace('.', ',')} %)`}
                  </p>
                )}
              </div>
              <Link to={`/clients/${sale.client?.id}`} className="sale-detail__client" onClick={onClose}>
                {sale.client?.name}
              </Link>
            </div>

            {!sale.isGift && (
              <dl className="sale-detail__figures">
                <div><dt>Pagado</dt><dd className="tabular-nums">{formatMoney(sale.payments.paid, sale.currencyCode)}</dd></div>
                <div><dt>Debe</dt><dd className="tabular-nums">{formatMoney(sale.payments.balance, sale.currencyCode)}</dd></div>
                <div><dt>Vencido</dt><dd className={`tabular-nums${compareDecimal(sale.payments.overdue, '0') > 0 ? ' sale-detail__danger' : ''}`}>{formatMoney(sale.payments.overdue, sale.currencyCode)}</dd></div>
                <div><dt>Utilidad cobrada</dt><dd className="tabular-nums">{formatMoney(sale.payments.collectedBase)}</dd></div>
              </dl>
            )}

            <dl className="sale-detail__dates">
              <div><dt>Venta</dt><dd>{formatDateOnly(sale.saleDate)}</dd></div>
              <div><dt>Inicio</dt><dd>{sale.startDate ? formatDateOnly(sale.startDate) : '—'}</dd></div>
              <div><dt>Entrega estimada</dt><dd>{sale.estimatedDeliveryDate ? formatDateOnly(sale.estimatedDeliveryDate) : '—'}</dd></div>
              <div><dt>Entregada</dt><dd>{sale.actualDeliveryDate ? formatDateOnly(sale.actualDeliveryDate) : '—'}</dd></div>
            </dl>

            {sale.installments.length > 0 && (
              <section className="sale-detail__section">
                <h4>Plan de pagos</h4>
                <ul className="sale-installments">
                  {sale.installments.map((item) => (
                    <li key={item.id} className={`sale-installments__item${item.status === 'void' ? ' sale-installments__item--void' : ''}`}>
                      <Link to={`/finance/receivables/${item.id}`} onClick={onClose} className="sale-installments__concept">
                        <span className="sale-installments__code">{item.code}</span>
                        {item.concept}
                      </Link>
                      <span className="sale-installments__due">Vence {formatDateOnly(item.dueDate)}</span>
                      <span className="sale-installments__amount tabular-nums">{formatMoney(item.total, item.currencyCode)}</span>
                      <Badge tone={item.isOverdue ? 'danger' : DOCUMENT_STATUSES[item.status].tone} dot>
                        {item.isOverdue ? 'Vencida' : DOCUMENT_STATUSES[item.status].label}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {unscheduled && sale.status !== 'cancelled' && (
              <section className="sale-detail__section">
                <Alert tone="warning" title={`Faltan ${formatMoney(unscheduled, sale.currencyCode)} por programar`}>
                  Reparte lo que falta en cuotas para que quede por cobrar.
                </Alert>
                {canSell && (
                  <div className="sale-detail__schedule">
                    <Input label="Cuotas" type="number" min="1" max="60" value={schedule.count} onChange={(e) => setSchedule((s) => ({ ...s, count: e.target.value }))} />
                    <Input label="Primera cuota" type="date" min={today} value={schedule.firstDate} onChange={(e) => setSchedule((s) => ({ ...s, firstDate: e.target.value }))} />
                    <Button
                      icon={CalendarPlus}
                      loading={busy}
                      disabled={!schedulePlan.length}
                      onClick={() =>
                        run(
                          () => addSaleInstallments(sale.id, { installments: schedulePlan.map((i) => ({ amount: i.amount, dueDate: i.dueDate })), categoryId: sale.category?.id }),
                          () => `${schedulePlan.length} cuota${schedulePlan.length === 1 ? '' : 's'} programada${schedulePlan.length === 1 ? '' : 's'}.`
                        )
                      }
                    >
                      Programar
                    </Button>
                  </div>
                )}
              </section>
            )}

            {(sale.contract || sale.recurringServices.length > 0) && (
              <section className="sale-detail__section">
                <h4>
                  <Repeat aria-hidden="true" /> Mensualidad
                </h4>
                {sale.recurringServices.map((s) => (
                  <p key={s.id} className="sale-detail__recurring">
                    <strong>{s.name}</strong> · {formatMoney(s.subtotal, s.currencyCode)} {SERVICE_CYCLES[s.billingCycle]?.short}
                    {s.nextBillingDate && ` · próximo cobro ${formatDateOnly(s.nextBillingDate)}`}
                  </p>
                ))}
                {sale.contract && (
                  <Link to={`/contracts/${sale.contract.id}`} onClick={onClose} className="sale-detail__link">
                    Ver contrato {sale.contract.code}
                  </Link>
                )}
              </section>
            )}

            {sale.status === 'cancelled' && (
              <Alert tone="info" title={`Cancelada${sale.cancelledBy ? ` por ${sale.cancelledBy.fullName}` : ''}`}>
                Motivo: {sale.cancelReason}
              </Alert>
            )}

            {canSell && sale.status !== 'cancelled' && (
              <div className="sale-detail__actions">
                {sale.status === 'in_progress' && (
                  <Button
                    icon={CheckCircle2}
                    loading={busy}
                    onClick={() => run(() => deliverProjectSale(sale.id), (u) => `${u.code} entregada el ${formatDateOnly(u.actualDeliveryDate)}.`)}
                  >
                    Marcar entregada
                  </Button>
                )}
                <Button variant="danger" icon={Ban} onClick={() => setCancelling(true)} disabled={busy}>
                  Cancelar venta
                </Button>
              </div>
            )}

            <AuditHistoryCard entityType="project_sale" entityId={sale.id} />
          </div>
        ) : null}
      </Modal>

      <VoidReasonModal
        open={cancelling}
        title={`¿Cancelar la venta ${sale?.code ?? ''}?`}
        consequence="Las cuotas sin pagos se anulan; lo que el cliente ya pagó se conserva. El contrato de mensualidad no se termina solo."
        confirmLabel="Cancelar venta"
        onConfirm={async (reason) => {
          const updated = await cancelProjectSale(sale.id, reason);
          setCancelling(false);
          toast.success(`${updated.code} cancelada.`);
          for (const w of updated.warnings ?? []) toast.warning(w.message);
          refresh(updated);
        }}
        onClose={() => setCancelling(false)}
      />
    </>
  );
}
