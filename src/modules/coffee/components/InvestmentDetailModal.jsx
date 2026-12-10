import { Ban, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getInvestment, voidInvestment } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime, formatMoney, formatRate } from '../../../utils/format';
import { VoidReasonModal } from '../../finance/components/VoidReasonModal';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { ACTIVITY_TYPES, FUNDING_SOURCES, INVESTMENT_STATUSES, quantityText } from '../coffee-labels';

/**
 * Detalle de una inversión de NexCoffe (Fase 34): corregir lo descriptivo o
 * anular (no se borra: el compensatorio lleva la fecha de hoy y, si salió de
 * una cuenta, la plata vuelve a esa cuenta).
 */
export function InvestmentDetailModal({ investmentId, version = 0, baseCurrency, canInvest, onEdit, onClose, onChanged }) {
  const toast = useToast();
  const [state, setState] = useState({ key: null, data: null, error: null });
  const [voiding, setVoiding] = useState(false);
  const key = investmentId ? `${investmentId}|${version}` : null;

  useEffect(() => {
    if (!investmentId) return undefined;
    let active = true;
    getInvestment(investmentId)
      .then((data) => active && setState({ key: `${investmentId}|${version}`, data, error: null }))
      .catch((error) => active && setState({ key: `${investmentId}|${version}`, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [investmentId, version]);

  const loading = Boolean(investmentId) && state.key !== key;
  const inv = loading ? null : state.data;
  const activity = inv ? ACTIVITY_TYPES[inv.activityType] : null;

  const confirmVoid = async (reason) => {
    const updated = await voidInvestment(inv.id, reason);
    toast.success(
      updated.account ? `${updated.code} anulada: la plata vuelve a ${updated.account.name} con fecha de hoy.` : `${updated.code} anulada: ya no cuenta en lo invertido.`
    );
    setVoiding(false);
    setState({ key, data: updated, error: null });
    onChanged?.(updated);
  };

  return (
    <>
      <Modal open={Boolean(investmentId)} onClose={onClose} title={inv ? `Inversión ${inv.code}` : 'Inversión'} size="md">
        {loading ? (
          <Skeleton height="240px" />
        ) : state.error ? (
          <Alert tone="danger" title="No se pudo cargar la inversión">
            {state.error}
          </Alert>
        ) : inv ? (
          <div className="expense-detail coffee-detail">
            <div className="expense-detail__head">
              <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
                <activity.icon />
              </span>
              <p className="expense-detail__amount tabular-nums">{formatMoney(inv.amount, inv.currencyCode)}</p>
              <Badge tone={INVESTMENT_STATUSES[inv.status].tone} dot>
                {INVESTMENT_STATUSES[inv.status].label}
              </Badge>
            </div>
            <p className="expense-detail__description">{inv.description}</p>

            <dl className="finance-facts">
              <div>
                <dt>Labor</dt>
                <dd>{activity.label}</dd>
              </div>
              <div>
                <dt>Fecha</dt>
                <dd className="tabular-nums">{formatDateOnly(inv.investmentDate)}</dd>
              </div>
              <div>
                <dt>Lote</dt>
                <dd>{inv.lot ? `${inv.lot.name} · ${inv.lot.code}` : 'Toda la finca'}</dd>
              </div>
              {(inv.product || inv.quantity) && (
                <div>
                  <dt>Qué se aplicó</dt>
                  <dd>{quantityText(inv)}</dd>
                </div>
              )}
              <div>
                <dt>Salió de</dt>
                <dd>
                  {FUNDING_SOURCES[inv.fundingSource].label}
                  {inv.account ? ` · ${inv.account.name}` : ''}
                  {inv.fundingNote ? ` · ${inv.fundingNote}` : ''}
                </dd>
              </div>
              {inv.exchangeRate !== '1.000000' && (
                <div>
                  <dt>En moneda base</dt>
                  <dd className="tabular-nums">
                    {formatMoney(inv.amountBase, baseCurrency)} · tasa {formatRate(inv.exchangeRate)}
                  </dd>
                </div>
              )}
              <div>
                <dt>Registrado por</dt>
                <dd>
                  {inv.createdBy?.fullName ?? '—'} · {formatDateTime(inv.createdAt)}
                </dd>
              </div>
              {inv.notes && (
                <div>
                  <dt>Notas</dt>
                  <dd>{inv.notes}</dd>
                </div>
              )}
            </dl>

            {inv.status === 'void' && (
              <Alert tone="info" title={`Anulada el ${formatDateTime(inv.voidedAt)}${inv.voidedBy ? ` por ${inv.voidedBy.fullName}` : ''}`}>
                Motivo: {inv.voidReason}.{' '}
                {inv.account ? `La plata volvió a ${inv.account.name} ${inv.reversal ? `el ${formatDateOnly(inv.reversal.investmentDate)}` : 'con la fecha de la anulación'}.` : 'Ya no cuenta en lo invertido.'}
              </Alert>
            )}

            {canInvest && inv.status === 'confirmed' && (
              <div className="finance-form__actions">
                <Button variant="ghost" icon={Pencil} onClick={() => onEdit(inv)}>
                  Corregir
                </Button>
                <Button variant="danger" icon={Ban} onClick={() => setVoiding(true)}>
                  Anular
                </Button>
              </div>
            )}

            <AuditHistoryCard entityType="coffee_investment" entityId={inv.id} />
          </div>
        ) : null}
      </Modal>

      <VoidReasonModal
        open={voiding}
        title={`¿Anular la inversión ${inv?.code ?? ''}?`}
        consequence={
          inv?.account
            ? 'No se borra: queda anulada y la plata vuelve a la cuenta con la fecha de hoy. Los saldos de fechas pasadas no cambian.'
            : 'No se borra: queda anulada y deja de contar en lo invertido.'
        }
        confirmLabel="Anular inversión"
        onConfirm={confirmVoid}
        onClose={() => setVoiding(false)}
      />
    </>
  );
}
