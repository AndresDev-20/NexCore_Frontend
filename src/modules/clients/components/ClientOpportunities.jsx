import { Briefcase, CalendarDays, FolderPlus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listOpportunities } from '../../../api/opportunities.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { OPPORTUNITY_STAGES } from '../client-labels';
import { OpportunityFormModal } from './OpportunityFormModal';
import { ProjectFormModal } from '../../projects/components/ProjectFormModal';
import { projectFromOpportunity } from '../../projects/project-labels';

/** Oportunidades del cliente: abiertas primero, luego las cerradas. */
export function ClientOpportunities({ client, canCreate, canEdit, refreshKey, onChanged }) {
  const { user: me, can } = useAuth();
  const [state, setState] = useState({ rows: [], loading: true });
  const [formState, setFormState] = useState(null);
  const [projectFrom, setProjectFrom] = useState(null);
  const canCreateProject = can('projects.create') && !client.isArchived;
  const today = todayIn(me.company?.timezone);

  useEffect(() => {
    let active = true;
    listOpportunities({ clientId: client.id, limit: 100, sort: 'createdAt', order: 'desc' })
      .then(({ rows }) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [client.id, refreshKey]);

  const open = state.rows.filter((o) => o.isOpen);
  const closed = state.rows.filter((o) => !o.isOpen);

  const renderItem = (opportunity, index) => {
    const stage = OPPORTUNITY_STAGES[opportunity.stage];
    const late = opportunity.isOpen && opportunity.expectedCloseDate && opportunity.expectedCloseDate < today;
    const content = (
      <>
        <span className={`opportunity-item__bar opportunity-item__bar--${opportunity.stage}`} aria-hidden="true" />
        <span className="opportunity-item__main">
          <span className="opportunity-item__title">{opportunity.title}</span>
          <span className="opportunity-item__meta">
            <Badge tone={stage.tone}>{stage.label}</Badge>
            {opportunity.isOpen && <span>{opportunity.probability} %</span>}
            {opportunity.isOpen && opportunity.expectedCloseDate && (
              <span className={late ? 'opportunity-item__late' : undefined}>
                <CalendarDays aria-hidden="true" />
                {late ? 'Debía cerrar el ' : 'Cierre '}
                {formatDateOnly(opportunity.expectedCloseDate)}
              </span>
            )}
            {!opportunity.isOpen && <span>Cerrada el {formatDateOnly(opportunity.closedAt)}</span>}
          </span>
          {opportunity.stage === 'lost' && opportunity.lostReason && (
            <span className="opportunity-item__reason">Motivo: {opportunity.lostReason}</span>
          )}
        </span>
        <span className="opportunity-item__amount">
          {opportunity.estimatedAmount ? formatMoney(opportunity.estimatedAmount, opportunity.currencyCode) : <span className="client-cell__none">Sin valor</span>}
        </span>
      </>
    );
    return (
      <li key={opportunity.id} style={{ '--i': index }}>
        {canEdit ? (
          <button type="button" className="opportunity-item opportunity-item--clickable" onClick={() => setFormState({ mode: 'edit', opportunity })}>
            {content}
          </button>
        ) : (
          <div className="opportunity-item">{content}</div>
        )}
        {opportunity.stage === 'won' && canCreateProject && (
          <button
            type="button"
            className="opportunity-item__project"
            onClick={() => setProjectFrom(projectFromOpportunity({ ...opportunity, client }, { canSeeFinancial: can('projects.financial') }))}
          >
            <FolderPlus aria-hidden="true" /> Crear proyecto con esta oportunidad
          </button>
        )}
      </li>
    );
  };

  return (
    <Card
      title="Oportunidades"
      subtitle={state.loading ? undefined : `${open.length} ${open.length === 1 ? 'abierta' : 'abiertas'} · ${closed.length} ${closed.length === 1 ? 'cerrada' : 'cerradas'}`}
      actions={
        canCreate && (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setFormState({ mode: 'create', client })}>
            Nueva
          </Button>
        )
      }
    >
      {state.loading ? (
        <div className="opportunity-list">
          <Skeleton height="56px" radius="10px" />
          <Skeleton height="56px" radius="10px" />
        </div>
      ) : state.rows.length === 0 ? (
        <EmptyState icon={Briefcase} title="Sin oportunidades" description="Registra los negocios que estás conversando con este cliente." />
      ) : (
        <ul className="opportunity-list">{[...open, ...closed].map(renderItem)}</ul>
      )}

      <OpportunityFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          onChanged();
        }}
      />
      <ProjectFormModal
        state={projectFrom ? { mode: 'create', initial: projectFrom } : null}
        onClose={() => setProjectFrom(null)}
        onSaved={() => {
          setProjectFrom(null);
          onChanged();
        }}
      />
    </Card>
  );
}
