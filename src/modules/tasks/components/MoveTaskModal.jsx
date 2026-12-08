import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Check } from 'lucide-react';
import { Button } from '../../../components/Button/Button';
import { Modal } from '../../../components/Modal/Modal';
import { TASK_STATUSES } from '../task-labels';

/**
 * «Mover a»: alternativa al arrastre (celular y teclado). Otra columna → al
 * final de esa columna; en la misma columna → subir, bajar, al principio o al final.
 * state: { task, status, index, size } (posición actual dentro de su columna).
 */
export function MoveTaskModal({ state, statuses, counts, onClose, onMove }) {
  const move = (status, index) => {
    onMove(state.task, status, index);
    onClose();
  };

  return (
    <Modal open={Boolean(state)} onClose={onClose} title="Mover tarea" description={state?.task.title}>
      {state && (
        <div className="tsk-move">
          <section className="tsk-move__section">
            <h4 className="tsk-move__title">Cambiar de columna</h4>
            <ul className="tsk-move__list">
              {statuses.map((status) => {
                const current = status === state.status;
                return (
                  <li key={status}>
                    <button type="button" className={`tsk-move__option${current ? ' tsk-move__option--current' : ''}`} disabled={current} onClick={() => move(status)}>
                      <span className={`tsk-move__dot tsk-move__dot--${TASK_STATUSES[status].tone}`} aria-hidden="true" />
                      <span className="tsk-move__label">{TASK_STATUSES[status].label}</span>
                      <span className="tsk-move__count">{current ? <Check aria-label="Columna actual" /> : counts[status]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="tsk-move__hint">Queda al final de la columna elegida.</p>
          </section>

          {state.size > 1 && (
            <section className="tsk-move__section">
              <h4 className="tsk-move__title">Orden en «{TASK_STATUSES[state.status].label}» · posición {state.index + 1} de {state.size}</h4>
              <div className="tsk-move__order">
                <Button variant="secondary" size="sm" icon={ArrowUpToLine} disabled={state.index === 0} onClick={() => move(state.status, 0)}>
                  Al principio
                </Button>
                <Button variant="secondary" size="sm" icon={ArrowUp} disabled={state.index === 0} onClick={() => move(state.status, state.index - 1)}>
                  Subir
                </Button>
                <Button variant="secondary" size="sm" icon={ArrowDown} disabled={state.index === state.size - 1} onClick={() => move(state.status, state.index + 1)}>
                  Bajar
                </Button>
                <Button variant="secondary" size="sm" icon={ArrowDownToLine} disabled={state.index === state.size - 1} onClick={() => move(state.status, state.size - 1)}>
                  Al final
                </Button>
              </div>
            </section>
          )}
        </div>
      )}
    </Modal>
  );
}
