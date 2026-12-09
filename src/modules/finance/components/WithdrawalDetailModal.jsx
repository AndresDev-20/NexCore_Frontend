import { Ban } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getWithdrawal, voidWithdrawal } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime, formatMoney, formatRate } from '../../../utils/format';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { WITHDRAWAL_STATUSES } from '../finance-labels';
import { VoidReasonModal } from './VoidReasonModal';

/**
 * Detalle de un gasto personal (retiro del dueño) con su anulación
 * (Fase 31). Anular no borra: crea el movimiento contrario con fecha de hoy.
 */
export function WithdrawalDetailModal({ withdrawalId, baseCurrency, canVoid, onClose, onChanged }) {
  const toast = useToast();
  const [state, setState] = useState({ id: null, data: null, error: null });
  const [voiding, setVoiding] = useState(false);

  useEffect(() => {
    if (!withdrawalId) return undefined;
    let active = true;
    getWithdrawal(withdrawalId)
      .then((data) => active && setState({ id: withdrawalId, data, error: null }))
      .catch((error) => active && setState({ id: withdrawalId, data: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [withdrawalId]);

  const loading = Boolean(withdrawalId) && state.id !== withdrawalId;
  const w = loading ? null : state.data;

  const confirmVoid = async (reason) => {
    const updated = await voidWithdrawal(w.id, reason);
    toast.success(`${updated.code} anulado: el dinero vuelve a ${updated.account?.name ?? 'la cuenta'} con fecha de hoy.`);
    setVoiding(false);
    setState({ id: updated.id, data: updated, error: null });
    onChanged?.(updated);
  };

  return (
    <>
      <Modal open={Boolean(withdrawalId)} onClose={onClose} title={w ? `Gasto personal ${w.code}` : 'Gasto personal'} size="md">
        {loading ? (
          <Skeleton height="220px" />
        ) : state.error ? (
          <Alert tone="danger" title="No se pudo cargar el gasto">
            {state.error}
          </Alert>
        ) : w ? (
          <div className="expense-detail">
            <div className="expense-detail__head">
              <p className="expense-detail__amount tabular-nums">{formatMoney(w.amount, w.currencyCode)}</p>
              <Badge tone={WITHDRAWAL_STATUSES[w.status].tone} dot>
                {WITHDRAWAL_STATUSES[w.status].label}
              </Badge>
            </div>
            <p className="expense-detail__description">{w.description}</p>

            <dl className="finance-facts">
              <div>
                <dt>Fecha</dt>
                <dd className="tabular-nums">{formatDateOnly(w.withdrawalDate)}</dd>
              </div>
              <div>
                <dt>Categoría</dt>
                <dd>{w.category?.name ?? '—'}</dd>
              </div>
              <div>
                <dt>Salió de</dt>
                <dd>{w.account ? `${w.account.name} · ${w.account.currencyCode}` : '—'}</dd>
              </div>
              {w.exchangeRate !== '1.000000' && (
                <div>
                  <dt>En moneda base</dt>
                  <dd className="tabular-nums">
                    {formatMoney(w.amountBase, baseCurrency)} · tasa {formatRate(w.exchangeRate)}
                  </dd>
                </div>
              )}
              <div>
                <dt>Registrado por</dt>
                <dd>
                  {w.createdBy?.fullName ?? '—'} · {formatDateTime(w.createdAt)}
                </dd>
              </div>
              {w.notes && (
                <div>
                  <dt>Notas</dt>
                  <dd>{w.notes}</dd>
                </div>
              )}
            </dl>

            {w.status === 'void' && (
              <Alert tone="info" title={`Anulado el ${formatDateTime(w.voidedAt)}${w.voidedBy ? ` por ${w.voidedBy.fullName}` : ''}`}>
                Motivo: {w.voidReason}. El dinero volvió a la cuenta {w.reversal ? `el ${formatDateOnly(w.reversal.withdrawalDate)}` : 'con la fecha de la anulación'}.
              </Alert>
            )}

            {canVoid && w.status === 'confirmed' && (
              <div className="finance-form__actions">
                <Button variant="danger" icon={Ban} onClick={() => setVoiding(true)}>
                  Anular gasto
                </Button>
              </div>
            )}

            <AuditHistoryCard entityType="owner_withdrawal" entityId={w.id} />
          </div>
        ) : null}
      </Modal>

      <VoidReasonModal
        open={voiding}
        title={`¿Anular el gasto ${w?.code ?? ''}?`}
        consequence="No se borra: queda anulado y el dinero vuelve a la cuenta con la fecha de hoy. Los saldos de fechas pasadas no cambian."
        confirmLabel="Anular gasto"
        onConfirm={confirmVoid}
        onClose={() => setVoiding(false)}
      />
    </>
  );
}
