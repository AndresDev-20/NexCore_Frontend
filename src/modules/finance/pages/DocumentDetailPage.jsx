import { AlertTriangle, ArrowLeft, Ban, CheckCircle2, FolderKanban, HandCoins, Pencil, Repeat, Send, Server, Trash2, Wallet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteDocument, getDocument, voidDocument } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { compareDecimal, paidPercent } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime, formatMoney, formatRate } from '../../../utils/format';
import { DocumentFormModal } from '../components/DocumentFormModal';
import { IssueDocumentModal } from '../components/IssueDocumentModal';
import { PaymentFormModal } from '../components/PaymentFormModal';
import { VoidReasonModal } from '../components/VoidReasonModal';
import { DOCUMENT_KINDS, DOCUMENT_STATUSES, WITHHOLDING_TYPES } from '../finance-documents';
import { useFinanceLookups } from '../hooks/useFinanceLookups';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

/** Ficha de una cuenta por cobrar o por pagar: valores, fechas, acciones y pagos aplicados. */
export function DocumentDetailPage({ kind }) {
  const config = DOCUMENT_KINDS[kind];
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { can } = useAuth();
  const { lookups } = useFinanceLookups();

  const [state, setState] = useState({ doc: null, error: null, key: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [editOpen, setEditOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [voidOpen, setVoidOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const requestKey = `${id}|${refreshKey}`;

  useEffect(() => {
    let active = true;
    getDocument(kind, id)
      .then((doc) => active && setState({ doc, error: null, key: requestKey }))
      .catch((error) => active && setState({ doc: null, error, key: requestKey }));
    return () => {
      active = false;
    };
  }, [kind, id, requestKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const { doc, error } = state;

  if (error) {
    return (
      <div className="finance-detail">
        <Link to={config.path} className="finance-detail__back">
          <ArrowLeft aria-hidden="true" /> {capitalize(config.plural)}
        </Link>
        <Alert tone="danger" title={error.status === 404 ? `No encontramos la ${config.singular}` : `No se pudo abrir la ${config.singular}`}>
          {error.status === 404 ? 'Puede que se haya eliminado (los borradores se pueden eliminar).' : errorMessage(error)}
        </Alert>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="finance-detail">
        <Skeleton height="140px" />
        <Skeleton height="220px" />
      </div>
    );
  }

  const status = DOCUMENT_STATUSES[doc.status];
  const isDraft = doc.status === 'draft';
  const isVoid = doc.status === 'void';
  const hasPayments = compareDecimal(doc.amountPaid, '0') !== 0;
  const baseCurrency = lookups?.baseCurrency;
  const party = doc[config.partyAs];
  const percent = isDraft || isVoid ? 0 : paidPercent(doc.amountPaid, doc.total);

  const canEdit = can('finance.update') && !isVoid;
  const canIssue = can('finance.approve') && isDraft;
  const canDelete = can('finance.update') && isDraft;
  const canVoid = can('finance.void') && !isDraft && !isVoid;
  const canPay = can('finance.create') && ['issued', 'partially_paid'].includes(doc.status);

  const confirmDelete = async () => {
    try {
      await deleteDocument(kind, doc.id);
      toast.success('Se eliminó el borrador.');
      navigate(config.path);
    } catch (err) {
      setDeleteOpen(false);
      toast.error(errorMessage(err), { title: 'No se pudo eliminar' });
    }
  };

  const confirmVoid = async (reason) => {
    await voidDocument(kind, doc.id, reason);
    toast.success(`${doc.code} quedó anulada.`);
    setVoidOpen(false);
    refresh();
  };

  return (
    <div className="finance-detail">
      <Link to={config.path} className="finance-detail__back">
        <ArrowLeft aria-hidden="true" /> {capitalize(config.plural)}
      </Link>

      <Card className={`finance-doc finance-doc--${doc.status}`}>
        <div className="finance-doc__top">
          <div className="finance-doc__heading">
            <p className="finance-doc__eyebrow">
              {doc.code && <span className="finance-code">{doc.code}</span>}
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              {doc.isOverdue && (
                <Badge tone="danger">
                  <AlertTriangle aria-hidden="true" /> Vencida hace {doc.daysOverdue} día{doc.daysOverdue === 1 ? '' : 's'}
                </Badge>
              )}
            </p>
            <h3 className="finance-doc__title">{doc.concept}</h3>
            <p className="finance-doc__meta">
              {party && (config.partyLink && can(config.partyLink.permission) ? <Link to={config.partyLink.path(party.id)}>{party.name}</Link> : <span>{party.name}</span>)}
              {party?.isArchived && <Badge>Archivado</Badge>}
              {doc.project && (
                <>
                  <span aria-hidden="true">·</span>
                  <FolderKanban aria-hidden="true" />
                  {can('projects.read') ? <Link to={`/projects/${doc.project.id}`}>{doc.project.code} {doc.project.name}</Link> : <span>{doc.project.code} {doc.project.name}</span>}
                </>
              )}
              {doc.recurringService?.contract && (
                <>
                  <span aria-hidden="true">·</span>
                  <Repeat aria-hidden="true" />
                  {can('contracts.read') ? (
                    <Link to={`/contracts/${doc.recurringService.contract.id}`}>
                      {doc.recurringService.contract.code} · {doc.recurringService.name}
                    </Link>
                  ) : (
                    <span>
                      {doc.recurringService.contract.code} · {doc.recurringService.name}
                    </span>
                  )}
                  <span>
                    (período {formatDateOnly(doc.periodStart)} – {formatDateOnly(doc.periodEnd)})
                  </span>
                </>
              )}
              {doc.server && (
                <>
                  <span aria-hidden="true">·</span>
                  <Server aria-hidden="true" />
                  {can('infrastructure.read') ? (
                    <Link to={`/infrastructure/servers/${doc.server.id}`}>Servidor {doc.server.name}</Link>
                  ) : (
                    <span>Servidor {doc.server.name}</span>
                  )}
                </>
              )}
              {doc.category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{doc.category.name}</span>
                </>
              )}
            </p>
          </div>
          <div className="finance-doc__actions">
            {canPay && (
              <Button icon={HandCoins} onClick={() => setPayOpen(true)} disabled={!lookups}>
                {kind === 'receivable' ? 'Registrar cobro' : 'Registrar pago'}
              </Button>
            )}
            {canIssue && (
              <Button icon={Send} onClick={() => setIssueOpen(true)}>
                Emitir
              </Button>
            )}
            {canEdit && (
              <Button variant={isDraft ? 'secondary' : 'ghost'} icon={Pencil} onClick={() => setEditOpen(true)} disabled={!lookups}>
                {isDraft ? 'Editar' : 'Corregir notas'}
              </Button>
            )}
            {canDelete && (
              <Button variant="ghost" icon={Trash2} onClick={() => setDeleteOpen(true)}>
                Eliminar
              </Button>
            )}
            {canVoid && (
              <Button
                variant="ghost"
                icon={Ban}
                onClick={() => setVoidOpen(true)}
                disabled={hasPayments}
                title={hasPayments ? 'Tiene pagos aplicados: anula esos pagos primero' : undefined}
              >
                Anular
              </Button>
            )}
          </div>
        </div>
        {canVoid && hasPayments && (
          <p className="finance-note finance-doc__hint">Para anularla, primero anula los pagos que tiene aplicados.</p>
        )}

        {!isDraft && !isVoid && (
          <div className="finance-doc__progress">
            <div className="finance-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`${percent} % ${config.paidLabel.toLowerCase()}`}>
              <span className="finance-progress__bar" style={{ '--value': `${percent}%` }} />
            </div>
            <p className="finance-doc__progress-text">
              {doc.status === 'paid' ? (
                <>
                  <CheckCircle2 aria-hidden="true" /> Saldada por completo
                </>
              ) : (
                <>
                  {config.paidLabel} {formatMoney(doc.amountPaid, doc.currencyCode)} de {formatMoney(doc.total, doc.currencyCode)} · {percent} %
                </>
              )}
            </p>
          </div>
        )}
      </Card>

      {isDraft && (
        <Alert tone="info" title="Borrador">
          Aún no es un compromiso: no tiene código ni cuenta en los indicadores. {canIssue ? 'Emítela cuando esté lista.' : 'Quien tenga permiso para aprobar debe emitirla.'}
        </Alert>
      )}
      {isVoid && (
        <Alert tone="danger" title={`Anulada el ${formatDateTime(doc.voidedAt)}${doc.voidedBy ? ` por ${doc.voidedBy.fullName}` : ''}`}>
          Motivo: {doc.voidReason}
        </Alert>
      )}

      <div className="finance-split">
        <Card title="Valores" subtitle={doc.currencyCode}>
          <dl className="finance-facts finance-facts--amounts">
            <div>
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(doc.subtotal, doc.currencyCode)}</dd>
            </div>
            <div>
              <dt>IVA</dt>
              <dd className="tabular-nums">{formatMoney(doc.taxAmount, doc.currencyCode)}</dd>
            </div>
            <div className="finance-facts__total">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatMoney(doc.total, doc.currencyCode)}</dd>
            </div>
            {!isDraft && (
              <>
                <div>
                  <dt>{config.paidLabel}</dt>
                  <dd className="tabular-nums">{formatMoney(doc.amountPaid, doc.currencyCode)}</dd>
                </div>
                <div className="finance-facts__total">
                  <dt>{config.balanceLabel}</dt>
                  <dd className={`tabular-nums${doc.isOverdue ? ' finance-amount--out' : ''}`}>{isVoid ? '—' : formatMoney(doc.balance, doc.currencyCode)}</dd>
                </div>
              </>
            )}
          </dl>
          {doc.exchangeRate && doc.currencyCode !== baseCurrency && baseCurrency && (
            <p className="finance-note">
              Tasa de emisión {formatRate(doc.exchangeRate)} · equivale a <strong className="tabular-nums">{formatMoney(doc.totalBase, baseCurrency)}</strong>
            </p>
          )}
        </Card>

        <Card title="Datos">
          <dl className="finance-facts">
            <div>
              <dt>Emisión</dt>
              <dd>{formatDateOnly(doc.issueDate)}</dd>
            </div>
            <div>
              <dt>Vencimiento</dt>
              <dd className={doc.isOverdue ? 'finance-amount--out' : undefined}>{formatDateOnly(doc.dueDate)}</dd>
            </div>
            <div>
              <dt>{config.externalLabel}</dt>
              <dd>{doc.externalInvoiceNumber ?? <span className="finance-cell__none">Sin registrar</span>}</dd>
            </div>
            {doc.issuedAt && (
              <div>
                <dt>Emitida</dt>
                <dd>
                  {formatDateTime(doc.issuedAt)}
                  {doc.issuedBy ? ` · ${doc.issuedBy.fullName}` : ''}
                </dd>
              </div>
            )}
            {doc.notes && (
              <div className="finance-facts__full">
                <dt>Notas</dt>
                <dd className="finance-facts__notes">{doc.notes}</dd>
              </div>
            )}
          </dl>
        </Card>
      </div>

      {!isDraft && (
        <Card title="Pagos aplicados" subtitle="Lo que ha saldado este documento, con dinero o retenciones" flush>
          {doc.payments.length === 0 ? (
            <EmptyState icon={Wallet} title="Aún no hay pagos aplicados" description="Cuando se registren y confirmen pagos para este documento aparecerán aquí." />
          ) : (
            <ul className="finance-payments">
              {doc.payments.map((allocation) => (
                <li key={allocation.id} className={`finance-payments__item${allocation.status === 'void' ? ' finance-payments__item--void' : ''}`}>
                  <span className="finance-cell">
                    <span className="finance-cell__main">
                      {allocation.kind === 'withholding' ? WITHHOLDING_TYPES[allocation.withholdingType] : 'Pago'}{' '}
                      <span className="finance-code">{allocation.payment.code}</span>
                    </span>
                    <span className="finance-cell__meta">
                      {formatDateOnly(allocation.payment.paymentDate)}
                      {allocation.payment.account ? ` · ${allocation.payment.account.name}` : ''}
                      {allocation.payment.reference ? ` · ${allocation.payment.reference}` : ''}
                    </span>
                  </span>
                  <span className="finance-cell finance-cell--end">
                    <span className="finance-cell__main tabular-nums">{formatMoney(allocation.amount, doc.currencyCode)}</span>
                    {allocation.kind === 'cash' && allocation.payment.currencyCode !== doc.currencyCode && (
                      <span className="finance-cell__meta tabular-nums">
                        {formatMoney(allocation.amountPayment, allocation.payment.currencyCode)} · tasa {formatRate(allocation.exchangeRate)}
                      </span>
                    )}
                    {allocation.status === 'void' && <Badge tone="danger">Pago anulado</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {can('documents.read') && (
        <RelatedDocumentsCard
          link={{ field: kind === 'receivable' ? 'receivableId' : 'payableId', id: doc.id, label: doc.code ?? 'este borrador' }}
          title="Soportes"
          category={kind === 'receivable' ? 'invoice' : 'receipt'}
          emptyText="Adjunta la factura, el comprobante u otros soportes."
        />
      )}

      <AuditHistoryCard entityType={kind} entityId={doc.id} />

      <DocumentFormModal
        kind={kind}
        state={editOpen ? { mode: 'edit', document: doc } : null}
        lookups={lookups}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          refresh();
        }}
      />
      <PaymentFormModal
        state={payOpen ? { mode: 'create', direction: kind === 'receivable' ? 'incoming' : 'outgoing', document: doc } : null}
        lookups={lookups}
        onClose={() => setPayOpen(false)}
        onSaved={() => {
          setPayOpen(false);
          refresh();
        }}
      />
      <IssueDocumentModal
        kind={kind}
        doc={issueOpen ? doc : null}
        baseCurrency={baseCurrency}
        onClose={() => setIssueOpen(false)}
        onIssued={(issued) => {
          setIssueOpen(false);
          toast.success(`${issued.code} quedó emitida.`);
          refresh();
        }}
      />
      <VoidReasonModal
        open={voidOpen}
        title={`¿Anular ${doc.code ?? ''}?`}
        consequence={`La ${config.singular} no se borra: queda anulada con su motivo y deja de contar como pendiente.`}
        confirmLabel="Anular"
        onConfirm={confirmVoid}
        onClose={() => setVoidOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        title="¿Eliminar el borrador?"
        message="Un borrador no tiene código ni ha contado en ningún indicador: se elimina por completo (queda en la auditoría)."
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
