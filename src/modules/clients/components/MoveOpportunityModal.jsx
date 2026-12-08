import { ArrowRight, Check, PartyPopper, ThumbsDown } from 'lucide-react';
import { Modal } from '../../../components/Modal/Modal';
import { OPEN_STAGES, OPPORTUNITY_STAGES } from '../client-labels';

/**
 * "Mover a…": alternativa a arrastrar (teclado y celular).
 * opportunity: la oportunidad o null. Si está cerrada solo ofrece reabrir en una etapa abierta.
 * onMove(stage) para etapas abiertas; onClose(outcome) con 'won' | 'lost' abre el cierre.
 */
export function MoveOpportunityModal({ opportunity, onClose, onMove, onCloseOutcome }) {
  const isOpen = opportunity?.isOpen;
  return (
    <Modal
      open={Boolean(opportunity)}
      onClose={onClose}
      size="sm"
      title={isOpen ? 'Mover oportunidad' : 'Reabrir oportunidad'}
      description={opportunity?.title}
    >
      {opportunity && (
        <div className="move-list">
          <p className="move-list__label">{isOpen ? 'Etapa' : '¿En qué etapa la retomas?'}</p>
          {OPEN_STAGES.map((stage, index) => {
            const current = stage === opportunity.stage;
            return (
              <button
                key={stage}
                type="button"
                className={`move-list__option move-list__option--${stage}${current ? ' move-list__option--current' : ''}`}
                style={{ '--i': index }}
                disabled={current}
                data-autofocus={index === 0 && !current ? true : undefined}
                onClick={() => onMove(stage)}
              >
                <span className="move-list__dot" aria-hidden="true" />
                <span className="move-list__name">{OPPORTUNITY_STAGES[stage].label}</span>
                <span className="move-list__prob">{OPPORTUNITY_STAGES[stage].probability} %</span>
                {current ? <Check aria-label="Etapa actual" /> : <ArrowRight aria-hidden="true" />}
              </button>
            );
          })}

          {isOpen && (
            <div className="move-list__close">
              <button type="button" className="move-list__outcome move-list__outcome--won" onClick={() => onCloseOutcome('won')}>
                <PartyPopper aria-hidden="true" /> Ganada
              </button>
              <button type="button" className="move-list__outcome move-list__outcome--lost" onClick={() => onCloseOutcome('lost')}>
                <ThumbsDown aria-hidden="true" /> Perdida
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
