import { ArrowLeft, Ban, Building2, KeyRound, Package, Pencil, Server, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getInstallation, rotateInstallationSecret } from '../../../api/installations.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime, formatNumber } from '../../../utils/format';
import { timeAgo } from '../../notifications/notification-labels';
import { CopyableText } from '../../infrastructure/components/CopyableText';
import { CredentialsModal } from '../components/CredentialsModal';
import { InstallationFormModal } from '../components/InstallationFormModal';
import { RevokeInstallationModal } from '../components/RevokeInstallationModal';
import { WebhooksCard } from '../components/WebhooksCard';
import { useInstallationLookups } from '../hooks/useInstallationLookups';
import { CONNECTION_STATES, INSTALLATION_ENVIRONMENTS, INSTALLATION_TENANCIES } from '../product-labels';
import '../../infrastructure/Infrastructure.css';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

const BackLink = () => (
  <Link to="/products/installations" className="prd-detail__back">
    <ArrowLeft aria-hidden="true" /> Instalaciones
  </Link>
);

/**
 * Ficha de una instalación: conexión (último heartbeat, versión), datos,
 * tenants con su cliente y uso reportado, y los avisos enviados. Con
 * products.manage: editar, rotar el secreto (credenciales nuevas, una vez) y revocar.
 */
export function InstallationDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('products.manage');
  const lookups = useInstallationLookups(canManage);

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ installation: null, error: null });
  const [editing, setEditing] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [rotated, setRotated] = useState(null);

  useEffect(() => {
    let active = true;
    getInstallation(id)
      .then((installation) => active && setState({ installation, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, version]);

  const refresh = () => setVersion((v) => v + 1);
  const { installation, error } = state;

  if (error && !installation) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir la instalación">
          {error}
        </Alert>
      </div>
    );
  }
  if (!installation) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Skeleton height="140px" />
        <div className="prd-detail__columns">
          <Skeleton height="280px" />
          <Skeleton height="280px" />
        </div>
      </div>
    );
  }

  const connection = installation.connection;
  const connectionState = CONNECTION_STATES[connection.state];
  const environment = INSTALLATION_ENVIRONMENTS[installation.environment];
  const active = installation.status === 'active';

  const rotate = async () => {
    try {
      const result = await rotateInstallationSecret(installation.id);
      setConfirmRotate(false);
      setRotated(result);
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo rotar el secreto' });
    }
  };

  return (
    <div className="prd-detail">
      <BackLink />

      <Card className={`prd-hero prd-hero--${active ? (connection.state === 'online' ? 'active' : 'idle') : 'revoked'}`}>
        <div className="prd-hero__top">
          <div className="prd-hero__heading">
            <div className="prd-hero__eyebrow">
              <Badge tone={connectionState.tone} dot pulse={connection.state === 'online'}>
                {connectionState.label}
              </Badge>
              <Badge tone={environment.tone}>{environment.label}</Badge>
              <Badge>{INSTALLATION_TENANCIES[installation.tenancy].label}</Badge>
            </div>
            <h3 className="prd-hero__title">{installation.name}</h3>
            <div className="prd-hero__meta">
              <Link to={`/products/${installation.product.id}`}>
                <Package aria-hidden="true" />
                {installation.product.name}
              </Link>
              {installation.client &&
                (can('clients.read') ? (
                  <Link to={`/clients/${installation.client.id}`}>
                    <Building2 aria-hidden="true" />
                    {installation.client.name}
                  </Link>
                ) : (
                  <span>
                    <Building2 aria-hidden="true" />
                    {installation.client.name}
                  </span>
                ))}
              {installation.server && (
                <span>
                  <Server aria-hidden="true" />
                  {installation.server.name}
                </span>
              )}
            </div>
          </div>
          {canManage && (
            <div className="prd-hero__actions">
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)} disabled={!lookups}>
                {active ? 'Editar' : 'Editar notas'}
              </Button>
              {active && (
                <>
                  <Button variant="secondary" icon={KeyRound} onClick={() => setConfirmRotate(true)}>
                    Rotar secreto
                  </Button>
                  <Button variant="ghost" icon={Ban} onClick={() => setRevoking(true)}>
                    Revocar
                  </Button>
                </>
              )}
            </div>
          )}
        </div>
        {!active && (
          <p className="prd-muted">
            Revocada el {formatDateTime(installation.revokedAt)}: {installation.revokedReason}
          </p>
        )}
      </Card>

      <div className="prd-detail__columns">
        <div className="prd-detail__stack">
          <Card title="Conexión">
            <dl className="prd-facts">
              <div>
                <dt>Último heartbeat</dt>
                <dd>{connection.lastHeartbeatAt ? `${formatDateTime(connection.lastHeartbeatAt)} (${timeAgo(connection.lastHeartbeatAt)})` : 'Nunca'}</dd>
              </div>
              <div>
                <dt>Última llamada a NexCore</dt>
                <dd>{connection.lastSeenAt ? timeAgo(connection.lastSeenAt) : 'Nunca'}</dd>
              </div>
              <div>
                <dt>Versión que reporta</dt>
                <dd className="tabular-nums">{connection.reportedVersion ?? '—'}</dd>
              </div>
              <div>
                <dt>Ambiente que reporta</dt>
                <dd>{connection.reportedEnvironment ? INSTALLATION_ENVIRONMENTS[connection.reportedEnvironment].label : '—'}</dd>
              </div>
              <div>
                <dt>En ejecución desde</dt>
                <dd>{connection.startedAt ? formatDateTime(connection.startedAt) : '—'}</dd>
              </div>
              <div>
                <dt>Su manifiesto</dt>
                <dd>{installation.manifest ? `Versión ${installation.manifest.productVersion}` : 'Aún no lo envía'}</dd>
              </div>
            </dl>
            {connection.state === 'offline' && (
              <p className="prd-muted prd-muted--warning">Sin heartbeat en más de 2 horas y media: revisa que el despliegue esté en línea y tenga bien sus credenciales.</p>
            )}
          </Card>

          <Card title="Clientes en esta instalación" subtitle={installation.tenancy === 'multi' ? 'Cada cuenta aparece la primera vez que llega en un heartbeat.' : undefined}>
            {installation.tenants.length === 0 ? (
              <EmptyState icon={Users} title="Sin tenants todavía" description="Aparecerán cuando el producto envíe su primer heartbeat." />
            ) : (
              <ul className="prd-tenants">
                {installation.tenants.map((t) => (
                  <li key={t.id} className="prd-tenants__item">
                    <span className="prd-cell">
                      <span className="prd-cell__main">{t.client ? t.client.name : <span className="prd-cell__none">Sin cliente asignado</span>}</span>
                      <span className="prd-code">{t.tenantRef}</span>
                      <span className="prd-cell__meta">{t.lastSeenAt ? `Visto ${timeAgo(t.lastSeenAt)}` : 'Aún no reporta'}</span>
                    </span>
                    {t.usage && Object.keys(t.usage).length > 0 && (
                      <dl className="prd-usage">
                        {Object.entries(t.usage).map(([metric, value]) => (
                          <div key={metric}>
                            <dt className="prd-code">{metric}</dt>
                            <dd className="tabular-nums">{formatNumber(value)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="prd-detail__stack">
          <Card title="Datos">
            <dl className="prd-facts prd-facts--one">
              <div>
                <dt>URL base</dt>
                <dd>
                  <CopyableText text={installation.baseUrl} label="Copiar la URL" />
                </dd>
              </div>
              <div>
                <dt>Webhook</dt>
                <dd>
                  <CopyableText text={installation.webhookUrl} label="Copiar la URL del webhook" />
                </dd>
              </div>
              <div>
                <dt>ID de la instalación</dt>
                <dd>
                  <CopyableText text={installation.id} label="Copiar el ID" />
                </dd>
              </div>
              <div>
                <dt>Secreto</dt>
                <dd>
                  <span className="prd-code">••••{installation.secretHint}</span>
                  <span className="prd-cell__meta"> · generado el {formatDateTime(installation.secretRotatedAt)}</span>
                </dd>
              </div>
              {installation.notes && (
                <div>
                  <dt>Notas</dt>
                  <dd className="prd-text">{installation.notes}</dd>
                </div>
              )}
            </dl>
          </Card>
          <WebhooksCard installation={installation} canManage={canManage} version={version} />
          <AuditHistoryCard entityType="product_installation" entityId={installation.id} />
        </div>
      </div>

      {canManage && (
        <>
          <InstallationFormModal
            state={editing ? { mode: 'edit', installation } : null}
            lookups={lookups}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              refresh();
            }}
          />
          <ConfirmDialog
            open={confirmRotate}
            title="¿Generar un secreto nuevo?"
            message={`El secreto actual (••••${installation.secretHint}) deja de servir de inmediato: el producto no podrá hablar con NexCore hasta que pongas el nuevo en su servidor. Hazlo si el secreto se perdió o pudo filtrarse.`}
            confirmLabel="Rotar secreto"
            tone="danger"
            onConfirm={rotate}
            onClose={() => setConfirmRotate(false)}
          />
          <RevokeInstallationModal
            installation={installation}
            open={revoking}
            onClose={() => setRevoking(false)}
            onRevoked={() => {
              setRevoking(false);
              refresh();
            }}
          />
          <CredentialsModal
            result={rotated}
            reason="rotated"
            onClose={() => {
              setRotated(null);
              refresh();
            }}
          />
        </>
      )}
    </div>
  );
}
