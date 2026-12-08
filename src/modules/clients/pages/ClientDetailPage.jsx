import { Archive, ArchiveRestore, ArrowLeft, Building2, Globe, Mail, MapPin, Pencil, Phone, UserRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { archiveClient, getClient, unarchiveClient } from '../../../api/clients.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { countryName } from '../../../utils/countries';
import { errorMessage } from '../../../utils/errors';
import { formatDate, formatDateOnly } from '../../../utils/format';
import { CLIENT_STATUSES, formatTaxId, sourceLabel } from '../client-labels';
import { ActivityTimeline } from '../components/ActivityTimeline';
import { ClientFormModal } from '../components/ClientFormModal';
import { ClientOpportunities } from '../components/ClientOpportunities';
import { ClientProjects } from '../components/ClientProjects';
import { ClientFinanceCard } from '../../finance/components/ClientFinanceCard';
import { RelatedContractsCard } from '../../contracts/components/RelatedContractsCard';
import { ClientLicensesCard } from '../../products/components/ClientLicensesCard';
import { ReportLinks } from '../../reports/components/ReportLinks';
import { ContactsSection } from '../components/ContactsSection';
import { useCrmOptions } from '../hooks/useCrmOptions';
import '../ClientDetail.css';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

/** Ficha del cliente: datos, contactos, oportunidades e historial de seguimiento. */
export function ClientDetailPage() {
  const { id } = useParams();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { users } = useCrmOptions();

  const [state, setState] = useState({ client: null, loading: true, error: null });
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const load = useCallback(() => {
    return getClient(id)
      .then((client) => setState({ client, loading: false, error: null }))
      .catch((error) => setState({ client: null, loading: false, error }));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  /** Tras cualquier cambio: recargar la cabecera (estado, principal…) y las secciones. */
  const refreshAll = () => {
    load();
    setRefreshKey((key) => key + 1);
  };

  const { client, loading, error } = state;

  if (loading) {
    return (
      <div className="client-detail">
        <Skeleton height="180px" radius="14px" />
        <div className="client-detail__grid">
          <Skeleton height="320px" radius="14px" />
          <Skeleton height="320px" radius="14px" />
        </div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title={error?.status === 404 ? 'Cliente no encontrado' : 'No pudimos cargar el cliente'}
          description={error?.status === 404 ? 'Puede que no exista o que no pertenezca a tu empresa.' : errorMessage(error)}
          action={
            <Link to="/clients" className="client-detail__back">
              <ArrowLeft aria-hidden="true" /> Volver a clientes
            </Link>
          }
        />
      </Card>
    );
  }

  const archived = client.isArchived;
  const canUpdate = can('clients.update') && !archived;
  const canCreate = can('clients.create') && !archived;
  const canArchive = can('clients.delete');
  const status = CLIENT_STATUSES[client.status];
  const TypeIcon = client.type === 'person' ? UserRound : Building2;
  const archiveBlocked = !archived && client.openOpportunities > 0;

  const confirmArchive = async () => {
    try {
      await (archived ? unarchiveClient(client.id) : archiveClient(client.id));
      toast.success(archived ? `"${client.name}" se desarchivó.` : `"${client.name}" se archivó.`);
      setArchiveOpen(false);
      refreshAll();
    } catch (err) {
      setArchiveOpen(false);
      toast.error(errorMessage(err), { title: archived ? 'No se pudo desarchivar' : 'No se pudo archivar' });
    }
  };

  const facts = [
    { label: 'Identificación', value: formatTaxId(client) },
    {
      label: 'Ubicación',
      icon: MapPin,
      value: [client.address, client.city, client.countryCode !== 'CO' || !client.city ? countryName(client.countryCode) : null]
        .filter(Boolean)
        .join(', '),
    },
    { label: 'Correo', icon: Mail, value: client.email, href: client.email && `mailto:${client.email}` },
    { label: 'Teléfono', icon: Phone, value: client.phone, href: client.phone && `tel:${client.phone.replace(/\s/g, '')}` },
    { label: 'Sitio web', icon: Globe, value: client.website?.replace(/^https?:\/\//, ''), href: client.website, external: true },
    { label: 'Origen', value: client.source ? sourceLabel(client.source) : null },
    { label: 'Responsable', value: client.owner ? (client.owner.id === me.id ? `${client.owner.fullName} (tú)` : client.owner.fullName) : 'Sin asignar' },
    { label: 'Cliente desde', value: client.becameClientAt ? formatDateOnly(client.becameClientAt) : null },
    { label: 'Registrado', value: formatDate(client.createdAt) },
  ].filter((fact) => fact.value);

  return (
    <div className="client-detail">
      <Link to="/clients" className="client-detail__back">
        <ArrowLeft aria-hidden="true" /> Clientes
      </Link>

      <Card className="client-hero">
        <div className="client-hero__top">
          <span className={`client-hero__icon client-cell__icon--${client.status}`} aria-hidden="true">
            <TypeIcon />
          </span>
          <div className="client-hero__heading">
            <h3 className="client-hero__name">{client.name}</h3>
            <p className="client-hero__sub">
              {client.tradeName && <span>{client.tradeName}</span>}
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              {archived && <Badge>Archivado</Badge>}
              {client.openOpportunities > 0 && (
                <span>
                  {client.openOpportunities} {client.openOpportunities === 1 ? 'oportunidad abierta' : 'oportunidades abiertas'}
                </span>
              )}
            </p>
          </div>
          <div className="client-hero__actions">
            {canUpdate && (
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => setEditing(true)}>
                Editar
              </Button>
            )}
            {canArchive && (
              <Button
                variant="ghost"
                size="sm"
                icon={archived ? ArchiveRestore : Archive}
                disabled={archiveBlocked}
                title={archiveBlocked ? 'Cierra sus oportunidades abiertas (ganada o perdida) antes de archivarlo' : undefined}
                onClick={() => setArchiveOpen(true)}
              >
                {archived ? 'Desarchivar' : 'Archivar'}
              </Button>
            )}
          </div>
        </div>

        {archived && (
          <Alert tone="info" title="Cliente archivado">
            Su información se conserva y se puede consultar, pero no se modifica. Desarchívalo para volver a trabajar con él.
          </Alert>
        )}

        <dl className="client-hero__facts">
          {facts.map(({ label, value, icon: Icon, href, external }) => (
            <div key={label} className="client-hero__fact">
              <dt>{label}</dt>
              <dd>
                {Icon && <Icon aria-hidden="true" />}
                {href ? (
                  <a href={href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
        {client.notes && <p className="client-hero__notes">{client.notes}</p>}
      </Card>

      <div className="client-detail__grid">
        <div className="client-detail__main">
          <ActivityTimeline
            client={client}
            contacts={client.contacts}
            canCreate={canCreate}
            canEdit={canUpdate}
            refreshKey={refreshKey}
            onChanged={refreshAll}
          />
        </div>
        <div className="client-detail__side">
          <ContactsSection
            client={client}
            contacts={client.contacts}
            canCreate={canCreate}
            canEdit={canUpdate}
            onChanged={refreshAll}
          />
          <ClientOpportunities
            client={client}
            canCreate={canCreate}
            canEdit={canUpdate}
            refreshKey={refreshKey}
            onChanged={refreshAll}
          />
          {can('contracts.read') && <RelatedContractsCard filter={{ clientId: client.id }} refreshKey={refreshKey} />}
          {can('licenses.read') && <ClientLicensesCard clientId={client.id} clientName={client.name} refreshKey={refreshKey} />}
          {can('finance.read') && <ClientFinanceCard clientId={client.id} refreshKey={refreshKey} />}
          <ReportLinks
            variant="card"
            title="Reportes del cliente"
            links={[
              { key: 'income', label: 'Facturado y recibido por mes', params: { clientId: client.id } },
              { key: 'client-profitability', label: 'Rentabilidad del cliente', params: { clientId: client.id } },
              { key: 'receivables-aging', label: 'Cartera por edades', params: { clientId: client.id, groupBy: 'document' } },
              { key: 'recurring-services', label: 'Servicios recurrentes', params: { clientId: client.id } },
            ]}
          />
          {can('documents.read') && <RelatedDocumentsCard link={{ field: 'clientId', id: client.id, label: client.name }} emptyText="Aún no hay documentos de este cliente." />}
          <AuditHistoryCard entityType="client" entityId={client.id} />
          {can('projects.read') && (
            <ClientProjects client={client} canCreate={can('projects.create') && !archived} refreshKey={refreshKey} />
          )}
        </div>
      </div>

      <ClientFormModal
        state={editing ? { mode: 'edit', client } : null}
        users={users}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          refreshAll();
        }}
      />

      <ConfirmDialog
        open={archiveOpen}
        title={archived ? '¿Desarchivar el cliente?' : '¿Archivar el cliente?'}
        message={
          archived
            ? `"${client.name}" volverá a la lista y se podrá modificar de nuevo.`
            : `"${client.name}" dejará de aparecer en los listados y no se podrá modificar. No se borra nada: puedes desarchivarlo cuando quieras.`
        }
        confirmLabel={archived ? 'Desarchivar' : 'Archivar'}
        tone={archived ? 'primary' : 'danger'}
        onConfirm={confirmArchive}
        onClose={() => setArchiveOpen(false)}
      />
    </div>
  );
}
