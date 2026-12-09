import { Archive, ArchiveRestore, Building2, Mail, Pencil, Phone, Plus, Search, UserRound, UsersRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { archiveClient, listClients, unarchiveClient } from '../../../api/clients.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { countryName } from '../../../utils/countries';
import { errorMessage } from '../../../utils/errors';
import { CLIENT_SOURCES, CLIENT_STATUSES, formatTaxId } from '../client-labels';
import { ClientFormModal } from '../components/ClientFormModal';
import { useCrmOptions } from '../hooks/useCrmOptions';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;
const STATUS_KEYS = ['prospect', 'client', 'inactive'];

/** Pestaña Clientes: listado de clientes y prospectos. */
export function ClientsPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const canCreate = can('clients.create');
  const canUpdate = can('clients.update');
  const canArchive = can('clients.delete');
  const { users } = useCrmOptions();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [status, setStatus] = useState('');
  const [owner, setOwner] = useState('');
  const [source, setSource] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [counts, setCounts] = useState(null);

  const [formState, setFormState] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);

  const ownerId = owner === 'me' ? me.id : owner;

  // Cantidades por estado (para el selector), con los mismos filtros salvo el estado.
  useEffect(() => {
    let active = true;
    const base = { limit: 1, archived: archived ? 'true' : 'false' };
    if (debouncedSearch) base.search = debouncedSearch;
    if (ownerId) base.ownerId = ownerId;
    if (source) base.source = source;
    Promise.all(STATUS_KEYS.map((key) => listClients({ ...base, status: key })))
      .then((responses) => {
        if (!active) return;
        setCounts(Object.fromEntries(STATUS_KEYS.map((key, index) => [key, responses[index].meta.total])));
      })
      .catch(() => active && setCounts(null));
    return () => {
      active = false;
    };
  }, [debouncedSearch, ownerId, source, archived, refreshKey]);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: 'name', archived: archived ? 'true' : 'false' };
    if (debouncedSearch) params.search = debouncedSearch;
    if (status) params.status = status;
    if (ownerId) params.ownerId = ownerId;
    if (source) params.source = source;

    listClients(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los clientes' });
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, status, ownerId, source, archived, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);
  const resetPage = (setter) => (value) => {
    setPage(1);
    setter(value);
  };

  const confirmArchive = async () => {
    const { client, archive } = archiveTarget;
    try {
      await (archive ? archiveClient(client.id) : unarchiveClient(client.id));
      toast.success(archive ? `"${client.name}" se archivó.` : `"${client.name}" volvió a la lista de clientes.`);
      setArchiveTarget(null);
      refresh();
    } catch (error) {
      setArchiveTarget(null);
      toast.error(errorMessage(error), { title: archive ? 'No se pudo archivar' : 'No se pudo desarchivar' });
    }
  };

  const total = counts ? STATUS_KEYS.reduce((sum, key) => sum + counts[key], 0) : undefined;
  const statusOptions = [
    { value: '', label: 'Todos', count: total },
    ...STATUS_KEYS.map((key) => ({ value: key, label: `${CLIENT_STATUSES[key].label}s`, count: counts?.[key] })),
  ];

  const ownerOptions = [
    { value: '', label: 'Todos los responsables' },
    { value: 'me', label: 'Mis clientes' },
    ...users.filter((user) => user.id !== me.id).map((user) => ({ value: user.id, label: user.fullName })),
  ];

  const stop = (event) => event.stopPropagation();

  const columns = [
    {
      key: 'name',
      header: 'Cliente',
      render: (client) => {
        const TypeIcon = client.type === 'person' ? UserRound : Building2;
        return (
          <span className="client-cell">
            <span className={`client-cell__icon client-cell__icon--${client.status}`} aria-hidden="true">
              <TypeIcon />
            </span>
            <span className="client-cell__text">
              <span className="client-cell__name">{client.name}</span>
              <span className="client-cell__meta">
                {[client.tradeName, formatTaxId(client)].filter(Boolean).join(' · ') || (client.type === 'person' ? 'Persona natural' : 'Empresa')}
              </span>
            </span>
          </span>
        );
      },
    },
    {
      key: 'contact',
      header: 'Contacto principal',
      render: (client) => {
        const contact = client.primaryContact;
        const email = contact?.email ?? client.email;
        const phone = contact?.phone ?? client.phone;
        return (
          <span className="client-cell__text">
            <span className="client-cell__contact">{contact?.fullName ?? <span className="client-cell__none">Sin contacto</span>}</span>
            <span className="client-cell__links">
              {phone && (
                <a href={`tel:${phone.replace(/\s/g, '')}`} onClick={stop} className="client-cell__link">
                  <Phone aria-hidden="true" />
                  {phone}
                </a>
              )}
              {email && (
                <a href={`mailto:${email}`} onClick={stop} className="client-cell__link" title={email}>
                  <Mail aria-hidden="true" />
                  <span className="client-cell__email">{email}</span>
                </a>
              )}
            </span>
          </span>
        );
      },
    },
    {
      key: 'city',
      header: 'Ubicación',
      render: (client) => (
        <span className="client-cell__text">
          <span>{client.city ?? <span className="client-cell__none">—</span>}</span>
          {client.countryCode !== 'CO' && <span className="client-cell__meta">{countryName(client.countryCode)}</span>}
        </span>
      ),
    },
    {
      key: 'owner',
      header: 'Responsable',
      render: (client) =>
        client.owner ? (
          <span>{client.owner.id === me.id ? 'Tú' : client.owner.fullName}</span>
        ) : (
          <span className="client-cell__none">Sin asignar</span>
        ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (client) => (
        <span className="client-cell__badges">
          <Badge tone={CLIENT_STATUSES[client.status].tone} dot>
            {CLIENT_STATUSES[client.status].label}
          </Badge>
          {client.isArchived && <Badge>Archivado</Badge>}
        </span>
      ),
    },
  ];

  if (canUpdate || canArchive) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (client) => (
        <span className="client-cell__actions">
          {canUpdate && !client.isArchived && (
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              iconOnly
              title="Editar"
              aria-label={`Editar ${client.name}`}
              onClick={(event) => {
                stop(event);
                setFormState({ mode: 'edit', client });
              }}
            />
          )}
          {canArchive && (
            <Button
              variant="ghost"
              size="sm"
              icon={client.isArchived ? ArchiveRestore : Archive}
              iconOnly
              title={client.isArchived ? 'Desarchivar' : 'Archivar'}
              aria-label={`${client.isArchived ? 'Desarchivar' : 'Archivar'} ${client.name}`}
              onClick={(event) => {
                stop(event);
                setArchiveTarget({ client, archive: !client.isArchived });
              }}
            />
          )}
        </span>
      ),
    });
  }

  const hasFilters = Boolean(debouncedSearch || status || owner || source);

  return (
    <>
      <div className="crm-toolbar">
        <div className="crm-toolbar__filter">
          <Segmented label="Filtrar por estado" options={statusOptions} value={status} onChange={resetPage(setStatus)} />
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })}>
            Nuevo cliente
          </Button>
        )}
      </div>

      <Card flush className="crm-card">
        <FilterBar className="client-filters" activeCount={[owner, source, archived].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por nombre, identificación, correo o ciudad"
            value={search}
            onChange={(event) => resetPage(setSearch)(event.target.value)}
            aria-label="Buscar clientes"
          />
          <Select
            aria-label="Filtrar por responsable"
            value={owner}
            onChange={(event) => resetPage(setOwner)(event.target.value)}
            options={ownerOptions}
          />
          <Select
            aria-label="Filtrar por origen"
            value={source}
            onChange={(event) => resetPage(setSource)(event.target.value)}
            options={[{ value: '', label: 'Todo origen' }, ...CLIENT_SOURCES]}
          />
          <label className="client-filters__archived">
            <Switch checked={archived} label="Ver archivados" onChange={resetPage(setArchived)} />
            <span>Ver archivados</span>
          </label>
        </FilterBar>

        <DataTable
          caption={archived ? 'Clientes archivados' : 'Clientes y prospectos'}
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(client) => navigate(`/clients/${client.id}`)}
          empty={{
            icon: UsersRound,
            title: archived
              ? 'No hay clientes archivados'
              : hasFilters
                ? 'No hay clientes con esos filtros'
                : 'Aún no hay clientes',
            description: hasFilters
              ? 'Cambia o limpia los filtros.'
              : !archived && canCreate
                ? 'Registra tu primer prospecto: cuando gane una oportunidad pasará a ser cliente.'
                : undefined,
          }}
        />
      </Card>

      <ClientFormModal
        state={formState}
        users={users}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        title={archiveTarget?.archive ? '¿Archivar el cliente?' : '¿Desarchivar el cliente?'}
        message={
          archiveTarget?.archive
            ? `"${archiveTarget.client.name}" dejará de aparecer en los listados y no se podrá modificar. No se borra nada: puedes desarchivarlo cuando quieras.`
            : `"${archiveTarget?.client.name ?? ''}" volverá a la lista y se podrá modificar de nuevo.`
        }
        confirmLabel={archiveTarget?.archive ? 'Archivar' : 'Desarchivar'}
        tone={archiveTarget?.archive ? 'danger' : 'primary'}
        onConfirm={confirmArchive}
        onClose={() => setArchiveTarget(null)}
      />
    </>
  );
}
