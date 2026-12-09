import { ListChecks, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listTasks } from '../../../api/tasks.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { TaskFormModal } from '../components/TaskFormModal';
import { useTaskLookups } from '../hooks/useTaskLookups';
import { OPEN_STATUSES, TASK_PRIORITIES, TASK_STATUSES, hoursText, priorityOptions } from '../task-labels';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 20;

const VIEWS = [
  { value: 'open', label: 'Abiertas', params: { status: OPEN_STATUSES.join(',') } },
  { value: 'mine', label: 'Mis tareas', params: { status: OPEN_STATUSES.join(','), mine: true } },
  { value: 'overdue', label: 'Vencidas', params: { overdue: true } },
  { value: 'done', label: 'Completadas', params: { status: 'done' } },
  { value: 'cancelled', label: 'Canceladas', params: { status: 'cancelled' } },
  { value: 'all', label: 'Todas', params: { includeClosed: true } },
];

/**
 * Lista de tareas de los proyectos visibles: vistas (abiertas, mías, vencidas,
 * cerradas), filtros por proyecto, prioridad y responsable, y búsqueda. Sin
 * proyecto se ordena por fecha límite y prioridad; con proyecto, como el tablero.
 */
export function TasksPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useTaskLookups();
  const canCreate = can('tasks.create');

  const [view, setView] = useState('open');
  const [filters, setFilters] = useState(() => ({ projectId: searchParams.get('projectId') ?? '', priority: '', assigneeEmployeeId: '' }));
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [form, setForm] = useState(null);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, ...VIEWS.find((v) => v.value === view).params };
    Object.entries(filters).forEach(([key, value]) => value && (params[key] = value));
    if (debouncedSearch) params.search = debouncedSearch;
    listTasks(params)
      .then(({ rows, meta }) => active && setResult({ rows, meta, loading: false }))
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las tareas' });
      });
    return () => {
      active = false;
    };
  }, [view, filters, debouncedSearch, page, version, toast]);

  const setFilter = (key) => (event) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: event.target.value }));
  };
  const hasFilters = Boolean(debouncedSearch || Object.values(filters).some(Boolean));
  const refresh = () => setVersion((v) => v + 1);

  const columns = [
    {
      key: 'title',
      header: 'Tarea',
      render: (t) => (
        <span className="tsk-cell">
          <span className="tsk-cell__main">{t.title}</span>
          <span className="tsk-cell__meta">
            <span className="tsk-code">{t.project?.code}</span> {t.project?.name}
          </span>
        </span>
      ),
    },
    {
      key: 'assignee',
      header: 'Responsable',
      render: (t) => (t.assignee ? t.assignee.fullName : <span className="tsk-cell__none">Sin asignar</span>),
    },
    {
      key: 'priority',
      header: 'Prioridad',
      render: (t) => <Badge tone={TASK_PRIORITIES[t.priority].tone}>{TASK_PRIORITIES[t.priority].label}</Badge>,
    },
    {
      key: 'dueDate',
      header: 'Fecha límite',
      render: (t) =>
        t.dueDate ? (
          <span className="tsk-cell">
            <span className="tabular-nums">{formatDateOnly(t.dueDate)}</span>
            {t.isOverdue && <Badge tone="danger">Vencida</Badge>}
          </span>
        ) : (
          <span className="tsk-cell__none">Sin fecha</span>
        ),
    },
    {
      key: 'hours',
      header: 'Horas',
      align: 'right',
      render: (t) => (
        <span className="tsk-cell tsk-cell--end">
          <span className="tabular-nums">
            {hoursText(t.loggedHours)}
            {t.estimatedHours && <span className="tsk-cell__meta"> de {hoursText(t.estimatedHours)}</span>}
          </span>
          {t.overEstimate && <Badge tone="warning">Supera lo estimado</Badge>}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (t) => (
        <Badge tone={TASK_STATUSES[t.status].tone} dot>
          {TASK_STATUSES[t.status].label}
        </Badge>
      ),
    },
  ];

  const projectOptions = (lookups?.projects ?? []).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  // Responsables: el equipo del proyecto elegido, o de todos los proyectos visibles.
  const people = new Map();
  (lookups?.projects ?? []).filter((p) => !filters.projectId || p.id === filters.projectId).forEach((p) => p.team.forEach((e) => people.set(e.id, e)));
  const assigneeOptions = [...people.values()].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es')).map((e) => ({ value: e.id, label: e.fullName }));
  const mineWithoutEmployee = view === 'mine' && lookups && !lookups.myEmployeeId;

  return (
    <>
      <div className="tsk-toolbar">
        <div className="tsk-toolbar__views">
          <Segmented
            label="Filtrar tareas"
            options={VIEWS}
            value={view}
            onChange={(value) => {
              setPage(1);
              setView(value);
            }}
          />
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setForm({ mode: 'create', projectId: filters.projectId || undefined })} disabled={!lookups || lookups.projects.length === 0}>
            Nueva tarea
          </Button>
        )}
      </div>

      <Card flush>
        <FilterBar className="tsk-filters" activeCount={[filters.projectId, filters.priority, filters.assigneeEmployeeId].filter(Boolean).length}>
          <Input
            icon={Search}
            placeholder="Buscar por título"
            value={search}
            onChange={(event) => {
              setPage(1);
              setSearch(event.target.value);
            }}
            aria-label="Buscar tareas"
          />
          <Select
            aria-label="Proyecto"
            placeholder="Todos los proyectos"
            options={projectOptions}
            value={filters.projectId}
            onChange={(event) => {
              setPage(1);
              setFilters((f) => ({ ...f, projectId: event.target.value, assigneeEmployeeId: '' }));
            }}
          />
          <Select aria-label="Prioridad" placeholder="Cualquier prioridad" options={priorityOptions} value={filters.priority} onChange={setFilter('priority')} />
          <Select aria-label="Responsable" placeholder="Cualquier responsable" options={assigneeOptions} value={filters.assigneeEmployeeId} onChange={setFilter('assigneeEmployeeId')} />
        </FilterBar>
        <DataTable
          caption="Tareas"
          columns={columns}
          rows={result.rows}
          loading={result.loading}
          skeletonRows={6}
          pagination={result.meta}
          onPageChange={setPage}
          onRowClick={(t) => navigate(`/tasks/${t.id}`)}
          empty={{
            icon: ListChecks,
            title: mineWithoutEmployee
              ? 'Tu usuario no está vinculado a un colaborador'
              : hasFilters
                ? 'No hay tareas con esos filtros'
                : view === 'open'
                  ? 'No hay tareas abiertas'
                  : 'No hay tareas en esta vista',
            description: mineWithoutEmployee
              ? 'Pide que te vinculen en Equipo para ver las tareas asignadas a ti.'
              : !hasFilters && view === 'open' && canCreate
                ? 'Crea la primera tarea de un proyecto y asígnala a alguien de su equipo.'
                : undefined,
          }}
        />
      </Card>

      <TaskFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          refresh();
        }}
      />
    </>
  );
}
