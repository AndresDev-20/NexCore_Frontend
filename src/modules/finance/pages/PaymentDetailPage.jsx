import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Ban, CheckCircle2, HandCoins, Pencil, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deletePayment, getPayment, voidPayment } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { compareDecimal } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime, formatMoney, formatRate } from '../../../utils/format';
import { AllocateUnappliedModal, ConfirmPaymentModal } from '../components/PaymentActionModals';
import { PaymentFormModal } from '../components/PaymentFormModal';
import { VoidReasonModal } from '../components/VoidReasonModal';
import { DOCUMENT_KINDS, PAYMENT_DIRECTIONS, PAYMENT_STATUSES, WITHHOLDING_TYPES } from '../finance-documents';
import { useFinanceLookups } from '../hooks/useFinanceLookups';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

/** Ficha de un recibo o egreso: datos, aplicaciones y acciones según estado y permisos. */
export function PaymentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { lookups } = useFinanceLookups();

  const [state, setState] = useState({ payment: null, error: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [dialog, setDialog] = useState(null); // 'edit' | 'confirm' | 'allocate' | 'void' | 'delete'

  useEffect(() => {
    let active = true;
    getPayment(id)
      .then((payment) => active && setState({ payment, error: null }))
      .catch((error) => active && setState({ payment: null, error }));
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const close = () => setDialog(null);
  const { payment, error } = state;

  if (error) {
    return (
      <div className="finance-detail">
        <Link to="/finance/payments" className="finance-detail__back">
          <ArrowLeft aria-hidden="true" /> Pagos
        </Link>
        <Alert tone="danger" title={error.status === 404 ? 'No encontramos el pago' : 'No se pudo abrir el pago'}>
          {error.status === 404 ? 'Puede que fuera un borrador eliminado.' : errorMessage(error)}
        </Alert>
      </div>
    );
  }
  if (!payment) {
    return (
      <div className="finance-detail">
        <Skeleton height="140px" />
        <Skeleton height="220px" />
      </div>
    );
  }

  const config = PAYMENT_DIRECTIONS[payment.direction];
  const docConfig = DOCUMENT_KINDS[config.docKind];
  const status = PAYMENT_STATUSES[payment.status];
  const isDraft = payment.status === 'draft';
  const isConfirmed = payment.status === 'confirmed';
  const party = payment.client ?? payment.vendor;
  const hasUnapplied = isConfirmed && compareDecimal(payment.unapplied, '0') > 0;
  const DirectionIcon = payment.direction === 'incoming' ? ArrowDownLeft : ArrowUpRight;

  const canEdit = isDraft && can('finance.update');
  const canConfirm = isDraft && can('finance.approve');
  const canAllocate = hasUnapplied && can('finance.approve');
  const canVoid = isConfirmed && payment.kind === 'payment' && can('finance.void');

  const confirmDelete = async () => {
    try {
      await deletePayment(payment.id);
      toast.success('Se eliminó el borrador.');
      navigate('/finance/payments');
    } catch (err) {
      close();
      toast.error(errorMessage(err), { title: 'No se pudo eliminar' });
    }
  };

  const confirmVoid = async (reason) => {
    await voidPayment(payment.id, reason);
    toast.success(`${payment.code} quedó anulado: se registró el movimiento compensatorio con fecha de hoy.`);
    close();
    refresh();
  };

  return (
    <div className="finance-detail">
      <Link to="/finance/payments" className="finance-detail__back">
        <ArrowLeft aria-hidden="true" /> Pagos
      </Link>

      <Card className={`finance-doc finance-doc--${isConfirmed ? 'paid' : payment.status}`}>
        <div className="finance-doc__top">
          <div className="finance-doc__heading">
            <p className="finance-doc__eyebrow">
              <span className={`finance-movement__icon finance-movement__icon--${payment.direction === 'incoming' ? 'in' : 'out'}`} aria-hidden="true">
                <DirectionIcon />
              </span>
              {payment.code && <span className="finance-code">{payment.code}</span>}
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              {hasUnapplied && <Badge tone="warning">Saldo a favor {formatMoney(payment.unapplied, payment.currencyCode)}</Badge>}
            </p>
            <h3 className="finance-doc__title tabular-nums">
              {config.label} por {formatMoney(payment.amount, payment.currencyCode)}
            </h3>
            <p className="finance-doc__meta">
              <span>{party?.name}</span>
              <span aria-hidden="true">·</span>
              <span>
                {config.movement} {payment.account?.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDateOnly(payment.paymentDate)}</span>
            </p>
          </div>
          <div className="finance-doc__actions">
            {canConfirm && (
              <Button icon={CheckCircle2} onClick={() => setDialog('confirm')}>
                Confirmar
              </Button>
            )}
            {canAllocate && (
              <Button icon={HandCoins} onClick={() => setDialog('allocate')}>
                Aplicar saldo a favor
              </Button>
            )}
            {canEdit && (
              <Button variant="secondary" icon={Pencil} onClick={() => setDialog('edit')} disabled={!lookups}>
                Editar
              </Button>
            )}
            {canEdit && (
              <Button variant="ghost" icon={Trash2} onClick={() => setDialog('delete')}>
                Eliminar
              </Button>
            )}
            {canVoid && (
              <Button variant="ghost" icon={Ban} onClick={() => setDialog('void')}>
                Anular
              </Button>
            )}
          </div>
        </div>
      </Card>

      {isDraft && (
        <Alert tone="info" title="Borrador">
          Aún no cuenta en el saldo de la cuenta ni baja el saldo de los documentos. {canConfirm ? 'Confírmalo cuando el dinero esté en la cuenta.' : 'Quien tenga permiso para aprobar debe confirmarlo.'}
        </Alert>
      )}
      {payment.status === 'void' && (
        <Alert tone="danger" title={`Anulado el ${formatDateTime(payment.voidedAt)}${payment.voidedBy ? ` por ${payment.voidedBy.fullName}` : ''}`}>
          Motivo: {payment.voidReason}.{' '}
          {payment.reversal && `El movimiento compensatorio quedó con fecha ${formatDateOnly(payment.reversal.paymentDate)}: el saldo de la cuenta antes de esa fecha no cambia.`}
        </Alert>
      )}

      <div className="finance-split">
        <Card title="Valores" subtitle={payment.currencyCode}>
          <dl className="finance-facts finance-facts--amounts">
            <div className="finance-facts__total">
              <dt>Monto</dt>
              <dd className="tabular-nums">{formatMoney(payment.amount, payment.currencyCode)}</dd>
            </div>
            <div>
              <dt>Aplicado con dinero</dt>
              <dd className="tabular-nums">{formatMoney(payment.amountAllocated, payment.currencyCode)}</dd>
            </div>
            <div>
              <dt>Saldo a favor</dt>
              <dd className="tabular-nums">{isConfirmed ? formatMoney(payment.unapplied, payment.currencyCode) : '—'}</dd>
            </div>
          </dl>
          {payment.exchangeRate && payment.currencyCode !== lookups?.baseCurrency && lookups && (
            <p className="finance-note">
              Tasa {formatRate(payment.exchangeRate)} · equivale a <strong className="tabular-nums">{formatMoney(payment.amountBase, lookups.baseCurrency)}</strong>
            </p>
          )}
        </Card>
        <Card title="Datos">
          <dl className="finance-facts">
            <div>
              <dt>Método</dt>
              <dd>{payment.paymentMethod?.name ?? <span className="finance-cell__none">Sin especificar</span>}</dd>
            </div>
            <div>
              <dt>Referencia</dt>
              <dd>{payment.reference ?? <span className="finance-cell__none">—</span>}</dd>
            </div>
            {payment.confirmedAt && (
              <div>
                <dt>Confirmado</dt>
                <dd>
                  {formatDateTime(payment.confirmedAt)}
                  {payment.confirmedBy ? ` · ${payment.confirmedBy.fullName}` : ''}
                </dd>
              </div>
            )}
            {payment.createdBy && (
              <div>
                <dt>Registrado por</dt>
                <dd>{payment.createdBy.fullName}</dd>
              </div>
            )}
            {payment.notes && (
              <div className="finance-facts__full">
                <dt>Notas</dt>
                <dd className="finance-facts__notes">{payment.notes}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      <Card title="Aplicado a" subtitle={`Las ${docConfig.plural} que salda este pago, con dinero o retenciones`} flush>
        {payment.allocations.length === 0 ? (
          <EmptyState icon={HandCoins} title="Sin aplicar" description={isConfirmed ? 'Todo el monto está como saldo a favor del tercero.' : 'Al confirmarlo, todo quedará como saldo a favor.'} />
        ) : (
          <ul className="finance-payments">
            {payment.allocations.map((a) => (
              <li key={a.id} className={`finance-payments__item${a.status === 'void' ? ' finance-payments__item--void' : ''}`}>
                <span className="finance-cell">
                  <span className="finance-cell__main">
                    {a.kind === 'withholding' ? WITHHOLDING_TYPES[a.withholdingType] : 'Pago'} ·{' '}
                    {a.document ? (
                      <Link to={`${docConfig.path}/${a.document.id}`} className="finance-code">
                        {a.document.code}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </span>
                  <span className="finance-cell__meta">
                    {a.document?.concept}
                    {a.document && a.status === 'active' && ` · saldo ${formatMoney(a.document.balance, a.document.currencyCode)}`}
                  </span>
                </span>
                <span className="finance-cell finance-cell--end">
                  <span className="finance-cell__main tabular-nums">{formatMoney(a.amount, a.document?.currencyCode ?? payment.currencyCode)}</span>
                  {a.kind === 'cash' && a.document && a.document.currencyCode !== payment.currencyCode && (
                    <span className="finance-cell__meta tabular-nums">
                      {formatMoney(a.amountPayment, payment.currencyCode)} · tasa {formatRate(a.exchangeRate)}
                    </span>
                  )}
                  {a.status === 'void' && <Badge tone="danger">Reversada</Badge>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {can('documents.read') && (
        <RelatedDocumentsCard link={{ field: 'paymentId', id: payment.id, label: payment.code ?? 'este borrador' }} title="Soportes" category="receipt" emptyText="Adjunta el comprobante de pago." />
      )}

      <AuditHistoryCard entityType="payment" entityId={payment.id} />

      <PaymentFormModal
        state={dialog === 'edit' ? { mode: 'edit', payment } : null}
        lookups={lookups}
        onClose={close}
        onSaved={() => {
          close();
          refresh();
        }}
      />
      <ConfirmPaymentModal
        payment={dialog === 'confirm' ? payment : null}
        baseCurrency={lookups?.baseCurrency}
        onClose={close}
        onConfirmed={(confirmed) => {
          close();
          toast.success(`${confirmed.code} quedó confirmado.`);
          refresh();
        }}
      />
      <AllocateUnappliedModal
        payment={dialog === 'allocate' ? payment : null}
        onClose={close}
        onAllocated={() => {
          close();
          toast.success('Se aplicó el saldo a favor.');
          refresh();
        }}
      />
      <VoidReasonModal
        open={dialog === 'void'}
        title={`¿Anular ${payment.code ?? ''}?`}
        consequence="El pago no se borra: sus aplicaciones se reversan (los documentos vuelven a quedar pendientes) y se crea el movimiento contrario con la fecha de hoy."
        confirmLabel="Anular pago"
        onConfirm={confirmVoid}
        onClose={close}
      />
      <ConfirmDialog
        open={dialog === 'delete'}
        title="¿Eliminar el borrador?"
        message="Un borrador no ha movido dinero ni saldado documentos: se elimina por completo (queda en la auditoría)."
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={close}
      />
    </div>
  );
}
