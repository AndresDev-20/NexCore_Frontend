import { ArrowRightLeft, CalendarDays, Clock } from 'lucide-react';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Badge } from '../../../components/Badge/Badge';
import { formatDateOnly } from '../../../utils/format';
import { TASK_PRIORITIES, hoursText } from '../task-labels';

/**
 * Tarjeta de una tarea en el tablero. Con permiso de edición se arrastra
 * (arrastrar y soltar nativo) y tiene el botón «Mover a» para celular y teclado.
 */
export function TaskCard({ task, canMove, dragging, onOpen, onMove, onDragStart, onDragEnd }) {
  const priority = TASK_PRIORITIES[task.priority];
  const closed = task.status === 'done' || task.status === 'cancelled';

  return (
    <article
      className={`tsk-card tsk-card--${task.priority}${dragging ? ' tsk-card--dragging' : ''}${closed ? ' tsk-card--closed' : ''}`}
      data-task-id={task.id}
      draggable={canMove}
      onDragStart={canMove ? (event) => onDragStart(event, task) : undefined}
      onDragEnd={canMove ? onDragEnd : undefined}
    >
      <button type="button" className="tsk-card__open" onClick={() => onOpen(task)}>
        <span className="tsk-card__title">{task.title}</span>
      </button>

      <div className="tsk-card__meta">
        <Badge tone={priority.tone}>{priority.label}</Badge>
        {task.dueDate && (
          <span className={`tsk-card__fact${task.isOverdue ? ' tsk-card__fact--danger' : ''}`} title={task.isOverdue ? 'Vencida' : 'Fecha límite'}>
            <CalendarDays aria-hidden="true" />
            {formatDateOnly(task.dueDate)}
            {task.isOverdue && <span className="sr-only"> (vencida)</span>}
          </span>
        )}
        {(task.loggedMinutes > 0 || task.estimatedHours) && (
          <span className={`tsk-card__fact${task.overEstimate ? ' tsk-card__fact--warning' : ''}`} title={task.overEstimate ? 'Supera lo estimado' : 'Horas registradas'}>
            <Clock aria-hidden="true" />
            {hoursText(task.loggedHours)}
            {task.estimatedHours && ` / ${hoursText(task.estimatedHours)}`}
          </span>
        )}
      </div>

      <div className="tsk-card__footer">
        {task.assignee ? (
          <span className="tsk-card__assignee">
            <Avatar name={task.assignee.fullName} size="sm" />
            <span>{task.assignee.fullName}</span>
          </span>
        ) : (
          <span className="tsk-card__assignee tsk-card__assignee--none">Sin asignar</span>
        )}
        {canMove && (
          <button type="button" className="tsk-card__move" onClick={() => onMove(task)} aria-label={`Mover "${task.title}"`} title="Mover a…">
            <ArrowRightLeft aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}
