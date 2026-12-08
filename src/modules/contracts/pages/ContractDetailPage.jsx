import { ArrowLeft, Building2, Ban, CirclePause, CirclePlay, FlagOff, FolderKanban, Pencil, PlayCircle, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getContract } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ContractChargesCard } from '../components/ContractChargesCard';
import { ContractFormModal } from '../components/ContractFormModal';
import { ContractServicesCard } from '../components/ContractServicesCard';
import { ContractStatusModal } from '../components/ContractStatusModal';
import { CONTRACT_ACTIONS, CONTRACT_STATUSES, contractType, daysText, daysTone } from '../contract-labels';
import { useContractLookups } from '../hooks/useContractLookups';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

/** Ficha del contrato: estado y acciones, datos, condiciones y (con finance.read) sus cobros. */
export function ContractDetailPage() {
  const { id } = useParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups } = useContractLookups();
  const today = todayIn(me.company?.timezone);
  const canUpdate = can('contracts.update');

  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ contract: null, error: null });
  const [editing, setEditing] = useState(false);
  const [action, setAction] = useState(null);

  useEffect(() => {
    let active = true;
    getContract(id)
      .then((contract) => active && setState({ contract, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const { contract, error } = state;

  if (error && !contract) {
    return (
      <div className="ctr-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir el contrato">
          {error}
        </Alert>
      </div>
    );
  }
  if (!contract) {
    return (
      <div className="ctr-detail">
        <BackLink />
        <Skeleton height="150px" />
        <div className="ctr-detail__columns">
          <Skeleton height="260px" />
          <Skeleton height="260px" />
        </div>
      </div>
    );
  }

  const status = CONTRACT_STATUSES[contract.status];
  const type = contractType(contract.type);
  const TypeIcon = type.icon;
  const allowed = CONTRACT_ACTIONS[contract.status];
  const canCancel = can('contracts.delete') && allowed.includes('cancelled');

  return (
    <div className="ctr-detail">
      <BackLink />

      <Card className={`ctr-hero ctr-hero--${contract.status}`}>
        <div className="ctr-hero__top">
          <div className="ctr-hero__heading">
            <div className="ctr-hero__eyebrow">
              <span className="ctr-code">{contract.code}</span>
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              <Badge>
                <TypeIcon aria-hidden="true" width={12} height={12} /> {type.label}
              </Badge>
              {contract.daysToEnd !== null && (
                <Badge tone={daysTone(contract.daysToEnd)}>
                  {contract.daysToEnd < 0 ? `Venció ${daysText(contract.daysToEnd).toLowerCase()}` : `Termina ${daysText(contract.daysToEnd).toLowerCase()}`}
                </Badge>
              )}
            </div>
            <h3 className="ctr-hero__title">{contract.title}</h3>
            <div className="ctr-hero__meta">
              {contract.client &&
                (can('clients.read') ? (
                  <Link to={`/clients/${contract.client.id}`}>
                    <Building2 aria-hidden="true" />
                    {contract.client.name}
                  </Link>
                ) : (
                  <span>
                    <Building2 aria-hidden="true" />
                    {contract.client.name}
                  </span>
                ))}
              {contract.project &&
                (can('projects.read') ? (
                  <Link to={`/projects/${contract.project.id}`}>
                    <FolderKanban aria-hidden="true" />
                    {contract.project.code} {contract.project.name}
                  </Link>
                ) : (
                  <span>
                    <FolderKanban aria-hidden="true" />
                    {contract.project.code} {contract.project.name}
                  </span>
                ))}
              {contract.owner && (
                <span>
                  <UserRound aria-hidden="true" />
                  {contract.owner.fullName}
                </span>
              )}
            </div>
          </div>
          {canUpdate && (
            <div className="ctr-hero__actions">
              {contract.status === 'draft' && (
                <Button icon={PlayCircle} onClick={() => setAction('activate')}>
                  Activar
                </Button>
              )}
              {contract.status === 'suspended' && (
                <Button icon={CirclePlay} onClick={() => setAction('resume')}>
                  Reanudar
                </Button>
              )}
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)} disabled={!lookups}>
                {['ended', 'cancelled'].includes(contract.status) ? 'Editar notas' : 'Editar'}
              </Button>
              {contract.status === 'active' && (
                <Button variant="ghost" icon={CirclePause} onClick={() => setAction('suspend')}>
                  Suspender
                </Button>
              )}
              {allowed.includes('ended') && (
                <Button variant="ghost" icon={FlagOff} onClick={() => setAction('end')}>
                  Terminar
                </Button>
              )}
              {canCancel && (
                <Button variant="ghost" icon={Ban} onClick={() => setAction('cancel')}>
                  Cancelar
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>

      {contract.status === 'cancelled' && (
        <Alert tone="danger" title={`Cancelado el ${formatDateOnly(contract.cancelledOn)}`}>
          {contract.cancellationReason}
        </Alert>
      )}

      <div className="ctr-detail__columns">
        <div className="ctr-detail__stack">
          <Card title="Datos del contrato">
            <dl className="ctr-facts">
              <div>
                <dt>Firmado</dt>
                <dd>{formatDateOnly(contract.signedOn)}</dd>
              </div>
              <div>
                <dt>Vigencia</dt>
                <dd>
                  {contract.startDate ? formatDateOnly(contract.startDate) : 'Sin inicio'} – {contract.endDate ? formatDateOnly(contract.endDate) : 'indefinido'}
                </dd>
              </div>
              <div>
                <dt>Renovación</dt>
                <dd>{contract.autoRenew ? `Automática por ${contract.renewalMonths} ${contract.renewalMonths === 1 ? 'mes' : 'meses'}` : 'Manual'}</dd>
              </div>
              <div>
                <dt>Aviso para no renovar</dt>
                <dd>
                  {contract.noticeDate ? (
                    <>
                      Hasta el {formatDateOnly(contract.noticeDate)}
                      <span className="ctr-facts__muted"> · {contract.noticeDays} días antes del fin</span>
                      {contract.daysToNotice !== null && (
                        <span className="ctr-facts__muted"> · {contract.daysToNotice < 0 ? 'ya pasó' : daysText(contract.daysToNotice).toLowerCase()}</span>
                      )}
                    </>
                  ) : (
                    <span className="ctr-facts__muted">{contract.noticeDays !== null ? `${contract.noticeDays} días (sin fecha de fin)` : 'Sin indicar'}</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>Valor pactado</dt>
                <dd className="tabular-nums">{contract.contractValue ? formatMoney(contract.contractValue, contract.currencyCode) : <span className="ctr-facts__muted">Sin indicar</span>}</dd>
              </div>
              {contract.endedOn && (
                <div>
                  <dt>Terminado</dt>
                  <dd>{formatDateOnly(contract.endedOn)}</dd>
                </div>
              )}
            </dl>
          </Card>

          <ContractServicesCard contract={contract} lookups={lookups} today={today} refreshKey={refreshKey} onChanged={refresh} />

          <Card title="Condiciones">
            {contract.terms ? <p className="ctr-text">{contract.terms}</p> : <p className="ctr-empty">Sin condiciones registradas.</p>}
          </Card>

          {contract.notes && (
            <Card title="Notas internas">
              <p className="ctr-text">{contract.notes}</p>
            </Card>
          )}
        </div>

        <div className="ctr-detail__stack">
          {can('finance.read') ? (
            <ContractChargesCard contractId={contract.id} clientId={contract.client?.id} refreshKey={refreshKey} />
          ) : (
            <Card title="Cobros del contrato">
              <p className="ctr-empty">Lo facturado y cobrado de este contrato lo ven quienes tienen permiso de Finanzas.</p>
            </Card>
          )}
          {can('documents.read') && (
            <RelatedDocumentsCard link={{ field: 'contractId', id: contract.id, label: `${contract.code} · ${contract.title}` }} category="contract" emptyText="Sube el contrato firmado, anexos u otrosíes." />
          )}
          <AuditHistoryCard entityType="contract" entityId={contract.id} />
        </div>
      </div>

      <ContractFormModal
        state={editing ? { mode: 'edit', contract } : null}
        lookups={lookups}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          refresh();
        }}
      />
      <ContractStatusModal
        contract={contract}
        action={action}
        today={today}
        onClose={() => setAction(null)}
        onSaved={(saved) => {
          const labels = { active: 'quedó activo', suspended: 'quedó suspendido', ended: 'quedó terminado', cancelled: 'quedó cancelado' };
          toast.success(`${saved.code} ${labels[saved.status]}.`);
          setAction(null);
          refresh();
        }}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/contracts" className="ctr-detail__back">
      <ArrowLeft aria-hidden="true" /> Contratos
    </Link>
  );
}
