import { Building2, CalendarDays, CheckCircle2, FolderKanban, LayoutGrid, List, Pencil, Plus, Search, Sparkles, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getProjectsSummary, listProjects } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Pagination } from '../../../components/DataTable/Pagination';
import { FilterPanel } from '../../../components/FilterPanel/FilterPanel';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { ProjectPriority, ProjectStatus, TechTags } from '../components/ProjectBits';
import { useProjectLookups } from '../hooks/useProjectLookups';
import { PROJECT_PRIORITIES, PROJECT_STATUSES, STATUS_ORDER, buyersText, categoryLabel, isDeliveryLate } from '../project-labels';
import '../Projects.css';

const PAGE_SIZE = 15;
const VIEW_KEY = 'nexcore.projects.view';
/** Estados que se muestran como accesos rápidos (los cerrados se ven con "Cerrados"). */
const SUMMARY_STATUSES = ['idea', 'quotation', 'approved', 'development', 'testing', 'production', 'maintenance', 'suspended'];

function readView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cards' ? 'cards' : 'table';
  } catch {
    return 'table';
  }
}

/** Módulo Proyectos: listado con resumen por estado, filtros y vista de tabla o tarjetas. */
export function ProjectsPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const lookups = useProjectLookups();
  const canCreate = can('projects.create');
  const canUpdate = can('projects.update');
  const canSeeFinancial = can('projects.financial');
  const seesAll = can('projects.read_all');
  const today = todayIn(me.company?.timezone);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [group, setGroup] = useState('active');
  const [status, setStatus] = useState('');
  const [clientId, setClientId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [priority, setPriority] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [view, setView] = useState(readView);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [summary, setSummary] = useState(null);
  const [formState, setFormState] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* el navegador no permite guardar: se usa la vista por defecto */
    }
  }, [view]);

  useEffect(() => {
    let active = true;
    getProjectsSummary()
      .then((data) => active && setSummary(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshKey]);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, archived: archived ? 'true' : 'false' };
    if (debouncedSearch) params.search = debouncedSearch;
    if (status) params.status = status;
    else if (group !== 'all') params.group = group;
    if (clientId) params.clientId = clientId;
    if (managerId) params.managerId = managerId;
    if (priority) params.priority = priority;

    listProjects(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los proyectos' });
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, group, status, clientId, managerId, priority, archived, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);
  const resetPage = (setter) => (value) => {
    setPage(1);
    setter(value);
  };
  const pickStatus = (next) => {
    setPage(1);
    setStatus((current) => (current === next ? '' : next));
  };

  const openEdit = (project) => canUpdate && !project.isArchived && setFormState({ mode: 'edit', project });
  const openDetail = (project) => navigate(`/projects/${project.id}`);

  // Fase 32: un proyecto se vende a varios clientes.
  const clientCell = (project) =>
    project.clients?.length ? (
      <span className="project-cell__client" title={project.clients.map((c) => c.name).join(', ')}>
        <Building2 aria-hidden="true" />
        {buyersText(project.clients)}
      </span>
    ) : (
      <span className="project-cell__own">
        <Sparkles aria-hidden="true" /> Sin ventas aún
      </span>
    );

  const deliveryCell = (project) => {
    const late = isDeliveryLate(project, today);
    if (project.actualDeliveryDate) {
      return (
        <span className="project-cell__date project-cell__date--done" title="Fecha de entrega real">
          <CheckCircle2 aria-hidden="true" />
          {formatDateOnly(project.actualDeliveryDate)}
        </span>
      );
    }
    if (!project.estimatedDeliveryDate) return <span className="project-cell__none">Sin fecha</span>;
    return (
      <span className={`project-cell__date${late ? ' project-cell__date--late' : ''}`} title={late ? 'La entrega estimada ya pasó' : undefined}>
        <CalendarDays aria-hidden="true" />
        {formatDateOnly(project.estimatedDeliveryDate)}
      </span>
    );
  };

  const columns = [
    {
      key: 'name',
      header: 'Proyecto',
      render: (project) => (
        <span className="project-cell">
          <span className="project-cell__code">{project.code}</span>
          <span className="project-cell__text">
            <span className="project-cell__name">{project.name}</span>
            <span className="project-cell__meta">
              {categoryLabel(project.category)}
              <ProjectPriority priority={project.priority} />
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'client',
      header: 'Cliente y responsable',
      render: (project) => (
        <span className="project-cell__stack">
          {clientCell(project)}
          <span className="project-cell__manager">
            <UserRound aria-hidden="true" />
            {project.manager?.fullName ?? <span className="project-cell__none">Sin responsable</span>}
          </span>
        </span>
      ),
    },
    { key: 'status', header: 'Estado', render: (project) => <ProjectStatus status={project.status} /> },
    { key: 'delivery', header: 'Entrega', render: deliveryCell },
  ];
  if (canSeeFinancial) {
    columns.push({
      key: 'price',
      header: 'Precio',
      align: 'right',
      render: (project) =>
        project.developmentPrice ? (
          <span className="project-cell__money">{formatMoney(project.developmentPrice, project.currencyCode)}</span>
        ) : (
          <span className="project-cell__none">—</span>
        ),
    });
  }
  if (canUpdate) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (project) =>
        !project.isArchived && (
          <Button
            variant="ghost"
            size="sm"
            icon={Pencil}
            iconOnly
            title="Editar"
            aria-label={`Editar ${project.name}`}
            onClick={(event) => {
              event.stopPropagation();
              openEdit(project);
            }}
          />
        ),
    });
  }

  const hasFilters = Boolean(debouncedSearch || status || clientId || managerId || priority);
  const emptyState = {
    icon: FolderKanban,
    title: archived ? 'No hay proyectos archivados' : hasFilters ? 'No hay proyectos con esos filtros' : seesAll ? 'Aún no hay proyectos' : 'Aún no participas en proyectos',
    description: hasFilters
      ? 'Cambia o limpia los filtros.'
      : !seesAll
        ? 'Verás aquí los proyectos de los que eres responsable o miembro del equipo.'
        : canCreate
          ? 'Registra los productos y desarrollos de Nexoon para seguir su avance.'
          : undefined,
  };

  return (
    <div className="projects-page">
      <header className="projects-page__header">
        <div>
          <h2 className="projects-page__title">Proyectos</h2>
          <p className="projects-page__subtitle">
            {seesAll ? 'Productos y desarrollos de Nexoon, su estado y su equipo.' : 'Los proyectos en los que participas.'}
          </p>
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })}>
            Nuevo proyecto
          </Button>
        )}
      </header>

      <div className="project-summary" aria-label="Proyectos por estado">
        {SUMMARY_STATUSES.map((key, index) => (
          <button
            key={key}
            type="button"
            className={`project-summary__item project-status--${key}${status === key ? ' project-summary__item--active' : ''}`}
            style={{ '--i': index }}
            aria-pressed={status === key}
            onClick={() => pickStatus(key)}
          >
            <span className="project-summary__count">{summary ? summary.byStatus[key] : '…'}</span>
            <span className="project-summary__label">
              <span className="project-status__dot" aria-hidden="true" />
              {PROJECT_STATUSES[key].label}
            </span>
          </button>
        ))}
      </div>

      <Card flush className="projects-page__card">
        <div className="project-filters">
          <div className="project-filters__row">
            <Input
              icon={Search}
              className="project-filters__search"
              placeholder="Buscar por nombre, código o descripción"
              value={search}
              onChange={(event) => resetPage(setSearch)(event.target.value)}
              aria-label="Buscar proyectos"
            />
            <Segmented
              label="Grupo"
              options={[
                { value: 'active', label: 'En curso' },
                { value: 'all', label: 'Todos' },
                { value: 'closed', label: 'Cerrados' },
              ]}
              value={status ? '' : group}
              onChange={(value) => {
                setStatus('');
                resetPage(setGroup)(value);
              }}
            />
            <Segmented
              label="Vista"
              options={[
                { value: 'table', label: 'Tabla', icon: List },
                { value: 'cards', label: 'Tarjetas', icon: LayoutGrid },
              ]}
              value={view}
              onChange={setView}
            />
          </div>
          <FilterPanel
            className="project-filters__row project-filters__row--secondary"
            activeCount={[status, clientId, managerId, priority].filter(Boolean).length + (archived ? 1 : 0)}
          >
          <Select
            aria-label="Filtrar por estado"
            value={status}
            onChange={(event) => resetPage(setStatus)(event.target.value)}
            options={[{ value: '', label: 'Todo estado' }, ...STATUS_ORDER.map((s) => ({ value: s, label: PROJECT_STATUSES[s].label }))]}
          />
          {lookups.available && (
            <>
              <Select
                aria-label="Filtrar por cliente"
                value={clientId}
                onChange={(event) => resetPage(setClientId)(event.target.value)}
                options={[{ value: '', label: 'Todo cliente' }, ...lookups.clients.map((c) => ({ value: c.id, label: c.name }))]}
              />
              <Select
                aria-label="Filtrar por responsable"
                value={managerId}
                onChange={(event) => resetPage(setManagerId)(event.target.value)}
                options={[{ value: '', label: 'Todo responsable' }, ...lookups.employees.map((e) => ({ value: e.id, label: e.fullName }))]}
              />
            </>
          )}
          <Select
            aria-label="Filtrar por prioridad"
            value={priority}
            onChange={(event) => resetPage(setPriority)(event.target.value)}
            options={[{ value: '', label: 'Toda prioridad' }, ...Object.entries(PROJECT_PRIORITIES).map(([value, { label }]) => ({ value, label }))]}
          />
          <label className="project-filters__archived">
            <Switch checked={archived} label="Ver archivados" onChange={resetPage(setArchived)} />
            <span>Archivados</span>
          </label>
          </FilterPanel>
        </div>

        {view === 'table' ? (
          <DataTable
            caption="Proyectos"
            columns={columns}
            rows={result.rows}
            loading={result.loading}
            skeletonRows={6}
            pagination={result.meta}
            onPageChange={setPage}
            onRowClick={openDetail}
            empty={emptyState}
          />
        ) : result.loading ? (
          <div className="project-grid">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} height="170px" radius="14px" />
            ))}
          </div>
        ) : result.rows.length === 0 ? (
          <EmptyState {...emptyState} />
        ) : (
          <>
            <ul className="project-grid">
              {result.rows.map((project, index) => (
                <li key={project.id} style={{ '--i': index }}>
                  <button
                    type="button"
                    className={`project-card project-status--${project.status}`}
                    onClick={() => openDetail(project)}
                  >
                    <span className="project-card__top">
                      <span className="project-cell__code">{project.code}</span>
                      <ProjectStatus status={project.status} />
                    </span>
                    <span className="project-card__name">{project.name}</span>
                    <span className="project-card__meta">
                      {clientCell(project)}
                      <ProjectPriority priority={project.priority} compact />
                    </span>
                    <TechTags technologies={project.technologies} max={4} />
                    <span className="project-card__footer">
                      <span>{project.manager?.fullName ?? 'Sin responsable'}</span>
                      {deliveryCell(project)}
                    </span>
                    {canSeeFinancial && project.developmentPrice && (
                      <span className="project-cell__money">{formatMoney(project.developmentPrice, project.currencyCode)}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            {result.meta && result.meta.totalPages > 1 && (
              <div className="project-grid__pagination">
                <Pagination meta={result.meta} onPageChange={setPage} />
              </div>
            )}
          </>
        )}
      </Card>

      <ProjectFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />
    </div>
  );
}
