import { ArrowLeft, CirclePause, CirclePlay, Globe, Hash, Pencil, PieChart, Power, RotateCcw, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getServer, getServerAllocations, listDomains, listInfrastructureServices, updateServer } from '../../../api/infrastructure.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { daysBetween, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney, formatNumber, formatPercent } from '../../../utils/format';
import { AllocationBar } from '../components/AllocationBar';
import { AllocationEditorModal } from '../components/AllocationEditorModal';
import { CancelAssetModal } from '../components/CancelAssetModal';
import { CopyableText } from '../components/CopyableText';
import { ServerFormModal } from '../components/ServerFormModal';
import { ServerPayablesCard } from '../components/ServerPayablesCard';
import {
  ASSET_STATUSES, DOMAIN_STATUSES, EXPIRED_DOMAIN, SERVER_KINDS, daysLeftText, daysLeftTone, priceText, resourcesText, serviceType,
} from '../infrastructure-labels';
import { useInfrastructureLookups } from '../hooks/useInfrastructureLookups';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { ServerMonitoringCard } from '../monitoring/ServerMonitoringCard';

/** Ficha del servidor: datos, contrato, reparto vigente con su historia, y lo que aloja. */
export function ServerDetailPage() {
  const { id } = useParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, reload: reloadLookups } = useInfrastructureLookups();
  const canManage = can('infrastructure.manage');
  const canSeeCosts = can('infrastructure.financial');
  const today = todayIn(me.company?.timezone);

  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ server: null, history: null, hosted: null, error: null });
  const [dialog, setDialog] = useState(null); // 'edit' | 'allocate' | 'cancel' | 'reactivate' | 'suspend' | 'resume'

  useEffect(() => {
    let active = true;
    Promise.all([
      getServer(id),
      getServerAllocations(id),
      Promise.all([listDomains({ serverId: id, includeEnded: true, limit: 100, sort: 'name' }), listInfrastructureServices({ serverId: id, includeCancelled: true, limit: 100 })]),
    ])
      .then(([server, history, [domains, services]]) => active && setState({ server, history, hosted: { domains: domains.rows, services: services.rows }, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  const refresh = () => setRefreshKey((k) => k + 1);
  const { server, history, hosted, error } = state;

  if (error && !server) {
    return (
      <div className="infra-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir el servidor">
          {error}
        </Alert>
      </div>
    );
  }

  if (!server) {
    return (
      <div className="infra-detail">
        <BackLink />
        <Skeleton height={140} />
        <div className="infra-detail__columns">
          <Skeleton height={260} />
          <Skeleton height={260} />
        </div>
      </div>
    );
  }

  const cancelled = server.status === 'cancelled';
  const latestFrom = history?.[0]?.validFrom ?? null;
  const daysLeft = server.renewsOn ? daysBetween(today, server.renewsOn) : null;
  const status = ASSET_STATUSES[server.status];
  const resources = resourcesText(server, formatNumber);

  const changeStatus = async (next, extra = {}) => {
    await updateServer(server.id, { status: next, ...extra });
    const messages = {
      cancelled: `"${server.name}" quedó cancelado.`,
      suspended: `"${server.name}" quedó suspendido.`,
      active: cancelled ? `"${server.name}" se reactivó. Define su reparto de nuevo si aloja proyectos.` : `"${server.name}" volvió a estar activo.`,
    };
    toast.success(messages[next]);
    setDialog(null);
    reloadLookups();
    refresh();
  };

  const confirmSimple = async () => {
    try {
      await changeStatus(dialog === 'suspend' ? 'suspended' : 'active');
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo cambiar el estado' });
    }
  };

  return (
    <div className="infra-detail">
      <BackLink />

      <Card className={`infra-hero infra-hero--${server.status}`}>
        <div className="infra-hero__top">
          <div className="infra-hero__heading">
            <div className="infra-hero__eyebrow">
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              <Badge>{SERVER_KINDS[server.kind]?.label}</Badge>
              {daysLeft !== null && !cancelled && <Badge tone={daysLeftTone(daysLeft)}>Renovación: {daysLeftText(daysLeft).toLowerCase()}</Badge>}
            </div>
            <h3 className="infra-hero__title">{server.name}</h3>
            <div className="infra-hero__meta">
              {server.vendor && (
                <span>
                  <Server aria-hidden="true" />
                  {[server.vendor.name, server.planName].filter(Boolean).join(' · ')}
                </span>
              )}
              {server.hostname && (
                <span className="infra-cell__mono">
                  <Globe aria-hidden="true" />
                  {server.hostname}
                </span>
              )}
              {server.ipAddress && (
                <span className="infra-cell__mono">
                  <Hash aria-hidden="true" />
                  {server.ipAddress}
                </span>
              )}
              {cancelled && <span>Cancelado el {formatDateOnly(server.cancelledOn)}</span>}
            </div>
          </div>
          {canManage && (
            <div className="infra-hero__actions">
              {!cancelled && (
                <Button icon={PieChart} onClick={() => setDialog('allocate')} disabled={!lookups}>
                  Repartir costo
                </Button>
              )}
              <Button variant="secondary" icon={Pencil} onClick={() => setDialog('edit')} disabled={!lookups}>
                Editar
              </Button>
              {server.status === 'active' && (
                <Button variant="ghost" icon={CirclePause} onClick={() => setDialog('suspend')}>
                  Suspender
                </Button>
              )}
              {server.status === 'suspended' && (
                <Button variant="ghost" icon={CirclePlay} onClick={() => setDialog('resume')}>
                  Reanudar
                </Button>
              )}
              {cancelled ? (
                <Button variant="secondary" icon={RotateCcw} onClick={() => setDialog('reactivate')}>
                  Reactivar
                </Button>
              ) : (
                <Button variant="ghost" icon={Power} onClick={() => setDialog('cancel')}>
                  Cancelar servidor
                </Button>
              )}
            </div>
          )}
        </div>
      </Card>

      <ServerMonitoringCard server={server} />

      <div className="infra-detail__columns">
        <div className="infra-detail__stack">
          <Card
            title="Reparto del costo"
            subtitle={
              cancelled
                ? `Cancelado el ${formatDateOnly(server.cancelledOn)}: ya no reparte costo. Su reparto hasta esa fecha está en la historia.`
                : latestFrom
                  ? `Vigente hoy. Las facturas del servidor se reparten con el reparto de su fecha.`
                  : 'Aún no se ha repartido: todo su costo es general de Nexoon.'
            }
          >
            {!cancelled && <AllocationBar allocation={server.allocation} legend large />}
          </Card>

          <Card title="Historia del reparto" subtitle="Cada reparto rige desde su fecha hasta el día antes del siguiente.">
            {history?.length ? (
              <ol className="infra-history">
                {history.map((period) => (
                  <li key={period.validFrom} className="infra-history__item">
                    <div className="infra-history__period">
                      <span>
                        Desde {formatDateOnly(period.validFrom)}
                        {period.validTo ? ` hasta ${formatDateOnly(period.validTo)}` : ''}
                      </span>
                      {!period.validTo && !cancelled ? <Badge tone="success">Vigente</Badge> : null}
                    </div>
                    <AllocationBar allocation={period} />
                    <span className="infra-history__projects">
                      {period.projects.map((p) => `${p.code} ${formatPercent(p.allocationPct, 2)}`).join(' · ')}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="infra-links__empty">Sin repartos registrados.</p>
            )}
          </Card>
        </div>

        <div className="infra-detail__stack">
          <Card title="Datos del servidor">
            <dl className="infra-facts">
              <div>
                <dt>Sistema operativo</dt>
                <dd>{server.operatingSystem ?? <span className="infra-cell__none">—</span>}</dd>
              </div>
              <div>
                <dt>Región</dt>
                <dd>{server.region ?? <span className="infra-cell__none">—</span>}</dd>
              </div>
              <div className="infra-facts__full">
                <dt>Recursos</dt>
                <dd>{resources || <span className="infra-cell__none">Sin registrar</span>}</dd>
              </div>
              <div>
                <dt>Contratado</dt>
                <dd>{formatDateOnly(server.contractedOn)}</dd>
              </div>
              <div>
                <dt>Renovación</dt>
                <dd>
                  {formatDateOnly(server.renewsOn)}
                  {server.renewsOn && <span className="infra-facts__muted"> · {server.autoRenew ? 'automática' : 'manual'}</span>}
                </dd>
              </div>
              {canSeeCosts && (
                <div className="infra-facts__full">
                  <dt>Precio contratado</dt>
                  <dd>{priceText(server, formatMoney) ?? <span className="infra-cell__none">Sin registrar</span>}</dd>
                </div>
              )}
              <div className="infra-facts__full">
                <dt>Dónde están las credenciales</dt>
                <dd>
                  <CopyableText text={server.credentialsLocation} label="Copiar dónde están las credenciales" />
                </dd>
              </div>
              {server.notes && (
                <div className="infra-facts__full">
                  <dt>Notas</dt>
                  <dd className="infra-facts__notes">{server.notes}</dd>
                </div>
              )}
            </dl>
          </Card>

          <Card title="Lo que aloja" subtitle="Dominios que apuntan a este servidor y servicios ligados a él.">
            {!hosted ? (
              <Skeleton height={80} />
            ) : hosted.domains.length + hosted.services.length === 0 ? (
              <p className="infra-links__empty">Ningún dominio ni servicio registrado en este servidor.</p>
            ) : (
              <ul className="infra-links">
                {hosted.domains.map((domain) => {
                  const badge = domain.isExpired ? EXPIRED_DOMAIN : DOMAIN_STATUSES[domain.status];
                  return (
                    <li key={domain.id} className="infra-links__item">
                      <Link className="infra-links__name" to={`/infrastructure/domains?search=${encodeURIComponent(domain.name)}`}>
                        <Globe aria-hidden="true" />
                        {domain.name}
                      </Link>
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </li>
                  );
                })}
                {hosted.services.map((service) => {
                  const Icon = serviceType(service.type).icon;
                  return (
                    <li key={service.id} className="infra-links__item">
                      <Link className="infra-links__name" to={`/infrastructure/services?search=${encodeURIComponent(service.name)}`}>
                        <Icon aria-hidden="true" />
                        {service.name}
                        <span className="infra-cell__meta">{serviceType(service.type).label}</span>
                      </Link>
                      <Badge tone={ASSET_STATUSES[service.status].tone}>{ASSET_STATUSES[service.status].label}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {can('finance.read') && <ServerPayablesCard serverId={server.id} />}
        </div>
      </div>

      <ServerFormModal
        state={dialog === 'edit' ? { mode: 'edit', server } : null}
        lookups={lookups}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          reloadLookups();
          refresh();
        }}
      />

      <AllocationEditorModal
        open={dialog === 'allocate'}
        server={server}
        latestFrom={latestFrom}
        projects={lookups?.projects ?? []}
        today={today}
        onClose={() => setDialog(null)}
        onSaved={() => {
          setDialog(null);
          refresh();
        }}
      />

      <AuditHistoryCard entityType="server" entityId={server.id} />

      <CancelAssetModal
        open={dialog === 'cancel'}
        title="Cancelar el servidor"
        description={`"${server.name}" dejará de estar en uso. Se conserva con su historia.`}
        dateLabel="Cancelado el"
        today={latestFrom && latestFrom > today ? latestFrom : today}
        minDate={latestFrom}
        consequence="El reparto vigente se cierra en esa fecha: las facturas posteriores ya no se podrán asignar a este servidor."
        confirmLabel="Cancelar servidor"
        onConfirm={(date) => changeStatus('cancelled', { cancelledOn: date })}
        onClose={() => setDialog(null)}
      />

      <ConfirmDialog
        open={['suspend', 'resume', 'reactivate'].includes(dialog)}
        title={dialog === 'suspend' ? '¿Suspender el servidor?' : dialog === 'resume' ? '¿Reanudar el servidor?' : '¿Reactivar el servidor?'}
        message={
          dialog === 'suspend'
            ? 'Queda registrado como suspendido. Su reparto y sus renovaciones se mantienen.'
            : dialog === 'resume'
              ? 'Vuelve a estar activo.'
              : 'Vuelve a estar activo. El reparto anterior no se reabre: defínelo de nuevo si aloja proyectos.'
        }
        confirmLabel={dialog === 'suspend' ? 'Suspender' : dialog === 'resume' ? 'Reanudar' : 'Reactivar'}
        tone={dialog === 'suspend' ? 'danger' : 'primary'}
        onConfirm={confirmSimple}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/infrastructure/servers" className="infra-detail__back">
      <ArrowLeft aria-hidden="true" /> Servidores
    </Link>
  );
}
