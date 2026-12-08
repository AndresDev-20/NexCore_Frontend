import { ArrowLeft, ArrowRightLeft, CalendarDays, Columns3, FolderKanban, Pencil, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getTask, moveTask } from '../../../api/tasks.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatDateTime } from '../../../utils/format';
import { MoveTaskModal } from '../components/MoveTaskModal';
import { TaskCommentsCard } from '../components/TaskCommentsCard';
import { TaskFormModal } from '../components/TaskFormModal';
import { TaskHoursCard } from '../components/TaskHoursCard';
import { useTaskLookups } from '../hooks/useTaskLookups';
import { TASK_PRIORITIES, TASK_STATUSES } from '../task-labels';
import { RelatedDocumentsCard } from '../../documents/components/RelatedDocumentsCard';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

const ALL_STATUSES = Object.keys(TASK_STATUSES);

/** Detalle de una tarea: datos y estado, descripción, comentarios y horas. */
export function TaskDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups } = useTaskLookups();
  const canEdit = can('tasks.update');

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ task: null, error: null });
  const [editing, setEditing] = useState(false);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    let active = true;
    getTask(id)
      .then((task) => active && setState({ task, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, version]);

  const refresh = () => setVersion((v) => v + 1);
  const { task, error } = state;

  if (error && !task) {
    return (
      <div className="tsk-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir la tarea">
          {error}
        </Alert>
      </div>
    );
  }
  if (!task || task.id !== id) {
    return (
      <div className="tsk-detail">
        <BackLink />
        <Skeleton height="150px" />
        <div className="tsk-detail__columns">
          <Skeleton height="240px" />
          <Skeleton height="240px" />
        </div>
      </div>
    );
  }

  const status = TASK_STATUSES[task.status];
  const priority = TASK_PRIORITIES[task.priority];

  const move = async (target, status, index) => {
    try {
      await moveTask(target.id, index === undefined ? { status } : { status, index });
      toast.success(`"${target.title}" pasó a ${TASK_STATUSES[status].label}.`);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo cambiar el estado' });
    }
  };

  return (
    <div className="tsk-detail">
      <BackLink />

      <Card className={`tsk-hero tsk-hero--${task.status}`}>
        <div className="tsk-hero__top">
          <div className="tsk-hero__heading">
            <div className="tsk-hero__eyebrow">
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              <Badge tone={priority.tone}>Prioridad {priority.label.toLowerCase()}</Badge>
              {task.isOverdue && <Badge tone="danger">Vencida</Badge>}
            </div>
            <h3 className="tsk-hero__title">{task.title}</h3>
            <div className="tsk-hero__meta">
              <span>
                <FolderKanban aria-hidden="true" />
                <Link to={`/projects/${task.project.id}`}>
                  <span className="tsk-code">{task.project.code}</span> {task.project.name}
                </Link>
              </span>
              <span>
                <UserRound aria-hidden="true" />
                {task.assignee ? task.assignee.fullName : 'Sin asignar'}
              </span>
              <span className={task.isOverdue ? 'tsk-hero__danger' : undefined}>
                <CalendarDays aria-hidden="true" />
                {task.dueDate ? `Para el ${formatDateOnly(task.dueDate)}` : 'Sin fecha límite'}
              </span>
            </div>
          </div>
          <div className="tsk-hero__actions">
            <Button variant="secondary" icon={Columns3} onClick={() => navigate(`/tasks/board?projectId=${task.project.id}`)}>
              Ver tablero
            </Button>
            {canEdit && (
              <>
                <Button variant="secondary" icon={ArrowRightLeft} onClick={() => setMoving(true)}>
                  Cambiar estado
                </Button>
                <Button icon={Pencil} onClick={() => setEditing(true)} disabled={!lookups}>
                  Editar
                </Button>
              </>
            )}
          </div>
        </div>
        <p className="tsk-hero__dates">
          Creada el {formatDateTime(task.createdAt)}
          {task.completedAt && ` · completada el ${formatDateTime(task.completedAt)}`}
          {task.cancelledAt && ` · cancelada el ${formatDateTime(task.cancelledAt)}`}
        </p>
      </Card>

      <div className="tsk-detail__columns">
        <div className="tsk-detail__stack">
          <Card title="Descripción">
            {task.description ? <p className="tsk-detail__description">{task.description}</p> : <p className="tsk-cell__none">Sin descripción.</p>}
          </Card>
          <TaskCommentsCard taskId={task.id} />
        </div>
        <div className="tsk-detail__stack">
          <TaskHoursCard task={task} lookups={lookups} baseCurrency={me.company?.baseCurrency ?? 'COP'} onChanged={refresh} />
          {can('documents.read') && <RelatedDocumentsCard link={{ field: 'taskId', id: task.id, label: `la tarea "${task.title}"` }} title="Adjuntos" emptyText="Esta tarea no tiene adjuntos." />}
          <AuditHistoryCard entityType="task" entityId={task.id} />
        </div>
      </div>

      <TaskFormModal
        state={editing ? { mode: 'edit', task } : null}
        lookups={lookups}
        onClose={() => setEditing(false)}
        onSaved={(saved) => {
          setEditing(false);
          // Eliminada desde el formulario: vuelve a la lista.
          if (saved === null) navigate('/tasks', { replace: true });
          else refresh();
        }}
      />
      <MoveTaskModal
        state={moving ? { task, status: task.status, index: 0, size: 1 } : null}
        statuses={ALL_STATUSES}
        counts={{}}
        onClose={() => setMoving(false)}
        onMove={move}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/tasks" className="tsk-detail__back">
      <ArrowLeft aria-hidden="true" /> Tareas
    </Link>
  );
}
