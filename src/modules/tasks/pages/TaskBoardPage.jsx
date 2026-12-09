import { FolderKanban, Plus } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { listTasks, moveTask } from '../../../api/tasks.api';
import { Button } from '../../../components/Button/Button';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Select } from '../../../components/Form/Select';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { MoveTaskModal } from '../components/MoveTaskModal';
import { TaskCard } from '../components/TaskCard';
import { TaskFormModal } from '../components/TaskFormModal';
import { useTaskLookups } from '../hooks/useTaskLookups';
import { TASK_STATUSES } from '../task-labels';
import { useScrollFade } from '../../../hooks/useScrollFade';

const ALL_STATUSES = Object.keys(TASK_STATUSES);
const STORAGE_KEY = 'nexcore.tasks.board-project';

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
};
const store = (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* sin almacenamiento: solo no se recuerda */
  }
};

/** Todas las tareas del proyecto (en páginas de 100), ya en orden de tablero. */
async function loadProjectTasks(projectId) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const result = await listTasks({ projectId, page, limit: 100 });
    rows.push(...result.rows);
    if (!result.meta || page >= result.meta.totalPages) return rows;
  }
}

const group = (rows) => Object.fromEntries(ALL_STATUSES.map((s) => [s, rows.filter((t) => t.status === s)]));

/** Mueve la tarea en el estado local (sin esperar al servidor). index: posición en la columna sin la tarea. */
function moveLocal(columns, task, status, index) {
  const next = Object.fromEntries(Object.entries(columns).map(([s, list]) => [s, list.filter((t) => t.id !== task.id)]));
  const target = next[status];
  const at = index === undefined ? target.length : Math.max(0, Math.min(index, target.length));
  next[status] = [...target.slice(0, at), { ...task, status }, ...target.slice(at)];
  return next;
}

/**
 * Tablero Kanban de un proyecto: una columna por estado, en el orden guardado.
 * Con tasks.update se arrastran las tarjetas (o se usa «Mover a»); el cambio
 * se ve al instante y, si el servidor lo rechaza, el tablero se recarga.
 */
export function TaskBoardPage() {
  // Fase 33: en el teléfono el tablero se desliza; el borde avisa que hay más columnas.
  const boardRef = useRef(null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = useAuth();
  const toast = useToast();
  const { lookups } = useTaskLookups();
  const canMove = can('tasks.update');
  const canCreate = can('tasks.create');

  const projects = lookups?.projects ?? [];
  const requested = searchParams.get('projectId') || readStored();
  // Sin elección previa: el primer proyecto donde el usuario está en el equipo (o el primero).
  const mine = lookups?.myEmployeeId ? projects.find((p) => p.team.some((e) => e.id === lookups.myEmployeeId)) : null;
  const projectId = projects.some((p) => p.id === requested) ? requested : ((mine ?? projects[0])?.id ?? '');

  const [state, setState] = useState({ key: null, columns: null });
  const [version, setVersion] = useState(0);
  const [showCancelled, setShowCancelled] = useState(false);
  const [drag, setDrag] = useState(null); // { task, status, index } destino actual
  const [moveState, setMoveState] = useState(null);
  const [form, setForm] = useState(null);
  const columnRefs = useRef({});
  const loadKey = `${projectId}|${version}`;

  useEffect(() => {
    if (!projectId) return undefined;
    let active = true;
    loadProjectTasks(projectId)
      .then((rows) => active && setState({ key: loadKey, columns: group(rows) }))
      .catch((error) => {
        if (!active) return;
        setState({ key: loadKey, columns: null });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el tablero' });
      });
    return () => {
      active = false;
    };
  }, [projectId, loadKey, toast]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const loading = Boolean(projectId) && state.key !== loadKey;
  const columns = state.columns;
  const statuses = showCancelled ? ALL_STATUSES : ALL_STATUSES.filter((s) => s !== 'cancelled');
  useScrollFade(boardRef, [statuses.length]);

  const selectProject = (id) => {
    store(id);
    setSearchParams(id ? { projectId: id } : {}, { replace: true });
  };

  const commitMove = async (task, status, index) => {
    const from = columns[task.status].findIndex((t) => t.id === task.id);
    if (status === task.status && (index ?? columns[status].length - 1) === from) return;
    setState((s) => ({ ...s, columns: moveLocal(s.columns, task, status, index) }));
    try {
      const saved = await moveTask(task.id, index === undefined ? { status } : { status, index });
      setState((s) => ({ ...s, columns: Object.fromEntries(Object.entries(s.columns).map(([k, list]) => [k, list.map((t) => (t.id === saved.id ? saved : t))])) }));
      if (status !== task.status) toast.success(`"${task.title}" pasó a ${TASK_STATUSES[status].label}.`);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo mover la tarea' });
      reload();
    }
  };

  /* ----------------------------- arrastrar ----------------------------- */

  const onDragStart = (event, task) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', task.id);
    setDrag({ task, status: task.status, index: null });
  };

  /** Posición de inserción según la altura del puntero (sin contar la tarjeta arrastrada). */
  const indexAt = (status, clientY) => {
    const cards = [...(columnRefs.current[status]?.querySelectorAll('[data-task-id]') ?? [])].filter((el) => el.dataset.taskId !== drag?.task.id);
    const at = cards.findIndex((el) => {
      const box = el.getBoundingClientRect();
      return clientY < box.top + box.height / 2;
    });
    return at === -1 ? cards.length : at;
  };

  const onDragOver = (event, status) => {
    if (!drag) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const index = indexAt(status, event.clientY);
    if (drag.status !== status || drag.index !== index) setDrag((d) => ({ ...d, status, index }));
  };

  const onDrop = (event, status) => {
    if (!drag) return;
    event.preventDefault();
    const { task } = drag;
    const index = indexAt(status, event.clientY);
    setDrag(null);
    commitMove(task, status, index);
  };

  const openMove = (task) => {
    const list = columns[task.status];
    setMoveState({ task, status: task.status, index: list.findIndex((t) => t.id === task.id), size: list.length });
  };

  /* ------------------------------ render ------------------------------ */

  if (lookups && projects.length === 0) {
    return <EmptyState icon={FolderKanban} title="No hay proyectos para mostrar" description="El tablero muestra las tareas de los proyectos activos de los que eres responsable o miembro." />;
  }

  const counts = columns ? Object.fromEntries(ALL_STATUSES.map((s) => [s, columns[s].length])) : {};

  return (
    <>
      <div className="tsk-toolbar">
        <div className="tsk-board__controls">
          <Select
            aria-label="Proyecto del tablero"
            options={projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))}
            value={projectId}
            onChange={(event) => selectProject(event.target.value)}
            disabled={!lookups}
          />
          <label className="tsk-board__toggle">
            <Switch checked={showCancelled} onChange={setShowCancelled} label="Mostrar canceladas" />
            <span>
              Canceladas{columns && counts.cancelled > 0 ? ` (${counts.cancelled})` : ''}
            </span>
          </label>
        </div>
        {canCreate && (
          <Button icon={Plus} onClick={() => setForm({ mode: 'create', projectId })} disabled={!lookups || !projectId}>
            Nueva tarea
          </Button>
        )}
      </div>

      {canMove && (
        <p className="tsk-board__hint">
          <span className="tsk-board__hint-pointer">Arrastra las tarjetas para cambiar su estado u orden, o usa el botón de mover de cada tarjeta.</span>
          <span className="tsk-board__hint-touch">Toca el botón de mover de cada tarjeta para cambiar su estado u orden.</span>
        </p>
      )}

      <div ref={boardRef} className="tsk-board" style={{ '--tsk-columns': statuses.length }} role="list" aria-label="Columnas del tablero">
        {statuses.map((status) => {
          const list = columns?.[status] ?? [];
          const isTarget = drag && drag.status === status && drag.index !== null;
          // La tarjeta arrastrada sigue en el DOM (quitarla cortaría el arrastre); el hueco se cuenta sin ella.
          let slot = 0;
          return (
            <section
              key={status}
              role="listitem"
              className={`tsk-column tsk-column--${status}${isTarget ? ' tsk-column--target' : ''}`}
              aria-label={`${TASK_STATUSES[status].label}: ${list.length} tareas`}
              onDragOver={(event) => onDragOver(event, status)}
              onDragLeave={(event) => {
                if (drag && !event.currentTarget.contains(event.relatedTarget)) setDrag((d) => ({ ...d, status: d.task.status, index: null }));
              }}
              onDrop={(event) => onDrop(event, status)}
            >
              <header className="tsk-column__header">
                <span className={`tsk-column__dot tsk-column__dot--${TASK_STATUSES[status].tone}`} aria-hidden="true" />
                <h3 className="tsk-column__title">{TASK_STATUSES[status].label}</h3>
                <span className="tsk-column__count">{loading ? '…' : list.length}</span>
              </header>
              <div
                className="tsk-column__body"
                ref={(el) => {
                  columnRefs.current[status] = el;
                }}
              >
                {loading || !columns ? (
                  <Skeleton height="72px" radius="10px" />
                ) : (
                  <>
                    {list.map((task) => {
                      const isDragged = drag?.task.id === task.id;
                      const showGap = isTarget && !isDragged && drag.index === slot;
                      if (!isDragged) slot += 1;
                      return (
                        <div key={task.id} className="tsk-column__slot">
                          {showGap && <span className="tsk-column__placeholder" aria-hidden="true" />}
                          <TaskCard
                            task={task}
                            canMove={canMove}
                            dragging={isDragged}
                            onOpen={(t) => navigate(`/tasks/${t.id}`)}
                            onMove={openMove}
                            onDragStart={onDragStart}
                            onDragEnd={() => setDrag(null)}
                          />
                        </div>
                      );
                    })}
                    {isTarget && drag.index >= slot && <span className="tsk-column__placeholder" aria-hidden="true" />}
                    {list.length === 0 && !isTarget && <p className="tsk-column__empty">Sin tareas</p>}
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <MoveTaskModal state={moveState} statuses={ALL_STATUSES} counts={counts} onClose={() => setMoveState(null)} onMove={commitMove} />

      <TaskFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          reload();
        }}
      />
    </>
  );
}
