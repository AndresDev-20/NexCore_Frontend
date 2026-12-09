import { ArrowRightLeft, CalendarDays, FolderPlus, GripVertical, PartyPopper, Plus, RotateCcw, ThumbsDown, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { changeOpportunityStage, getPipeline, listOpportunities } from '../../../api/opportunities.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useScrollFade } from '../../../hooks/useScrollFade';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { OPEN_STAGES, OPPORTUNITY_STAGES } from '../client-labels';
import { CloseOpportunityModal } from '../components/CloseOpportunityModal';
import { MoveOpportunityModal } from '../components/MoveOpportunityModal';
import { OpportunityFormModal } from '../components/OpportunityFormModal';
import { useCrmOptions } from '../hooks/useCrmOptions';
import { ProjectFormModal } from '../../projects/components/ProjectFormModal';
import { projectFromOpportunity } from '../../projects/project-labels';
import '../Pipeline.css';

const OPEN_LIMIT = 100;

const PERIODS = [
  { value: 'month', label: 'Este mes' },
  { value: 'quarter', label: '90 días' },
  { value: 'year', label: 'Este año' },
];

function periodRange(period, today) {
  if (period === 'month') return { closedFrom: `${today.slice(0, 8)}01`, closedTo: today };
  if (period === 'year') return { closedFrom: `${today.slice(0, 4)}-01-01`, closedTo: today };
  return { closedFrom: addDays(today, -89), closedTo: today };
}

/** "COP 15 M · ponderado 7,5 M" por cada moneda. */
function TotalsLine({ totals, weighted = true }) {
  if (!totals?.length) return <span className="pipeline-totals__empty">Sin valores</span>;
  return totals.map((t) => (
    <span key={t.currencyCode} className="pipeline-totals__item">
      <strong>{formatMoney(t.amount, t.currencyCode, { compact: true })}</strong>
      {weighted && t.weightedAmount && (
        <span className="pipeline-totals__weighted" title="Valor ponderado por la probabilidad">
          ≈ {formatMoney(t.weightedAmount, t.currencyCode, { compact: true })}
        </span>
      )}
    </span>
  ));
}

/** Pestaña Embudo: oportunidades abiertas por etapa (Kanban) y cerradas del período. */
export function PipelinePage() {
  // Fase 33: en el teléfono el tablero se desliza; el borde avisa que hay más columnas.
  const boardRef = useRef(null);
  useScrollFade(boardRef);
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { users } = useCrmOptions();
  const canCreate = can('clients.create');
  const canUpdate = can('clients.update');
  const today = todayIn(me.company?.timezone);

  const [owner, setOwner] = useState('');
  const [period, setPeriod] = useState('month');
  const [refreshKey, setRefreshKey] = useState(0);
  const [open, setOpen] = useState({ rows: [], total: 0, loading: true });
  const [closed, setClosed] = useState({ rows: [], loading: true });
  const [pipeline, setPipeline] = useState(null);

  const [dragging, setDragging] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [formState, setFormState] = useState(null);
  const [moveTarget, setMoveTarget] = useState(null);
  const [closeState, setCloseState] = useState(null);
  const [projectFrom, setProjectFrom] = useState(null);
  const canCreateProject = can('projects.create');

  const ownerId = owner === 'me' ? me.id : owner || undefined;
  const range = useMemo(() => periodRange(period, today), [period, today]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    let active = true;
    listOpportunities({ status: 'open', ownerId, limit: OPEN_LIMIT, sort: 'expectedCloseDate', order: 'asc' })
      .then(({ rows, meta }) => active && setOpen({ rows, total: meta.total, loading: false }))
      .catch((error) => {
        if (!active) return;
        setOpen({ rows: [], total: 0, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el embudo' });
      });
    return () => {
      active = false;
    };
  }, [ownerId, refreshKey, toast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPipeline({ ownerId, ...range }),
      listOpportunities({ status: 'closed', ownerId, ...range, limit: 50, sort: 'closedAt', order: 'desc' }),
    ])
      .then(([summary, { rows }]) => {
        if (!active) return;
        setPipeline(summary);
        setClosed({ rows, loading: false });
      })
      .catch(() => active && setClosed({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [ownerId, range, refreshKey]);

  const stageSummary = (stage) => pipeline?.stages.find((s) => s.stage === stage);

  /** Mover entre etapas abiertas (o reabrir): optimista, se revierte si falla. */
  const moveTo = async (opportunity, stage) => {
    setMoveTarget(null);
    if (opportunity.stage === stage) return;
    const previous = open.rows;
    if (opportunity.isOpen) {
      setOpen((state) => ({
        ...state,
        rows: state.rows.map((o) =>
          o.id === opportunity.id ? { ...o, stage, probability: OPPORTUNITY_STAGES[stage].probability } : o
        ),
      }));
    }
    try {
      await changeOpportunityStage(opportunity.id, { stage });
      if (!opportunity.isOpen) toast.success(`"${opportunity.title}" se reabrió en ${OPPORTUNITY_STAGES[stage].label}.`);
      refresh();
    } catch (error) {
      setOpen((state) => ({ ...state, rows: previous }));
      toast.error(errorMessage(error), { title: 'No se pudo mover la oportunidad' });
    }
  };

  const findOpen = (id) => open.rows.find((o) => o.id === id);

  const onDragStart = (event, opportunity) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', opportunity.id);
    setDragging(opportunity.id);
  };

  const onDragEnd = () => {
    setDragging(null);
    setDropTarget(null);
  };

  const dropProps = (target) =>
    canUpdate
      ? {
          onDragOver: (event) => {
            if (!dragging) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            if (dropTarget !== target) setDropTarget(target);
          },
          onDragLeave: (event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setDropTarget((t) => (t === target ? null : t));
          },
          onDrop: (event) => {
            event.preventDefault();
            const opportunity = findOpen(event.dataTransfer.getData('text/plain') || dragging);
            onDragEnd();
            if (!opportunity) return;
            if (target === 'won' || target === 'lost') setCloseState({ opportunity, outcome: target });
            else moveTo(opportunity, target);
          },
        }
      : {};

  const ownerOptionsList = [
    { value: '', label: 'Todos los responsables' },
    { value: 'me', label: 'Mis oportunidades' },
    ...users.filter((u) => u.id !== me.id).map((u) => ({ value: u.id, label: u.fullName })),
  ];

  const renderCard = (opportunity, index) => {
    const late = opportunity.expectedCloseDate && opportunity.expectedCloseDate < today;
    return (
      <li
        key={opportunity.id}
        className={`deal-card${dragging === opportunity.id ? ' deal-card--dragging' : ''}`}
        style={{ '--i': index }}
        draggable={canUpdate}
        onDragStart={(event) => onDragStart(event, opportunity)}
        onDragEnd={onDragEnd}
      >
        {canUpdate && <GripVertical className="deal-card__grip" aria-hidden="true" />}
        <button
          type="button"
          className="deal-card__main"
          onClick={() => canUpdate && setFormState({ mode: 'edit', opportunity })}
          disabled={!canUpdate}
          aria-label={canUpdate ? `Editar ${opportunity.title}` : undefined}
        >
          <span className="deal-card__title">{opportunity.title}</span>
          <span className="deal-card__amount">
            {opportunity.estimatedAmount ? formatMoney(opportunity.estimatedAmount, opportunity.currencyCode) : 'Sin valor'}
          </span>
        </button>
        <Link to={`/clients/${opportunity.client.id}`} className="deal-card__client">
          {opportunity.client.name}
        </Link>
        <div className="deal-card__footer">
          <span className="deal-card__prob" style={{ '--p': `${opportunity.probability}%` }}>
            {opportunity.probability} %
          </span>
          {opportunity.expectedCloseDate && (
            <span className={`deal-card__date${late ? ' deal-card__date--late' : ''}`} title={late ? 'La fecha estimada ya pasó' : 'Cierre estimado'}>
              <CalendarDays aria-hidden="true" />
              {formatDateOnly(opportunity.expectedCloseDate)}
            </span>
          )}
          <span className="deal-card__end">
            {opportunity.owner && (
              <span className="deal-card__owner" title={`Responsable: ${opportunity.owner.fullName}`}>
                <Avatar name={opportunity.owner.fullName} size="sm" />
              </span>
            )}
            {canUpdate && (
              <Button
                variant="ghost"
                size="sm"
                icon={ArrowRightLeft}
                iconOnly
                title="Mover a…"
                aria-label={`Mover ${opportunity.title}`}
                onClick={() => setMoveTarget(opportunity)}
              />
            )}
          </span>
        </div>
      </li>
    );
  };

  const won = closed.rows.filter((o) => o.stage === 'won');
  const lost = closed.rows.filter((o) => o.stage === 'lost');

  return (
    <>
      <div className="crm-toolbar">
        <div className="pipeline-summary">
          <span className="pipeline-summary__icon" aria-hidden="true">
            <TrendingUp />
          </span>
          <div>
            <p className="pipeline-summary__label">
              {pipeline ? `${pipeline.open.count} ${pipeline.open.count === 1 ? 'oportunidad abierta' : 'oportunidades abiertas'}` : 'Embudo'}
            </p>
            <p className="pipeline-totals">{pipeline ? <TotalsLine totals={pipeline.open.totals} /> : <Skeleton width="160px" height="14px" />}</p>
          </div>
        </div>
        <div className="pipeline-toolbar__actions">
          <Select aria-label="Filtrar por responsable" value={owner} onChange={(e) => setOwner(e.target.value)} options={ownerOptionsList} />
          {canCreate && (
            <Button icon={Plus} onClick={() => setFormState({ mode: 'create' })}>
              Nueva oportunidad
            </Button>
          )}
        </div>
      </div>

      {open.total > OPEN_LIMIT && (
        <p className="pipeline-note">Se muestran {OPEN_LIMIT} de {open.total} oportunidades abiertas: filtra por responsable para ver el resto.</p>
      )}

      <div ref={boardRef} className={`pipeline-board${dragging ? ' pipeline-board--dragging' : ''}`}>
        {OPEN_STAGES.map((stage) => {
          const cards = open.rows.filter((o) => o.stage === stage);
          const summary = stageSummary(stage);
          return (
            <section
              key={stage}
              className={`pipeline-column pipeline-column--${stage}${dropTarget === stage ? ' pipeline-column--over' : ''}`}
              aria-label={OPPORTUNITY_STAGES[stage].label}
              {...dropProps(stage)}
            >
              <header className="pipeline-column__header">
                <div className="pipeline-column__heading">
                  <span className="pipeline-column__dot" aria-hidden="true" />
                  <h3 className="pipeline-column__title">{OPPORTUNITY_STAGES[stage].label}</h3>
                  <span className="pipeline-column__count">{open.loading ? '…' : cards.length}</span>
                  {canCreate && (
                    <button
                      type="button"
                      className="pipeline-column__add"
                      title={`Nueva oportunidad en ${OPPORTUNITY_STAGES[stage].label}`}
                      aria-label={`Nueva oportunidad en ${OPPORTUNITY_STAGES[stage].label}`}
                      onClick={() => setFormState({ mode: 'create', stage })}
                    >
                      <Plus aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p className="pipeline-totals pipeline-totals--column">
                  <TotalsLine totals={summary?.totals} />
                </p>
              </header>
              {open.loading ? (
                <div className="pipeline-column__list">
                  <Skeleton height="96px" radius="12px" />
                </div>
              ) : cards.length === 0 ? (
                <p className="pipeline-column__empty">{dragging ? 'Suelta aquí' : 'Sin oportunidades'}</p>
              ) : (
                <ul className="pipeline-column__list">{cards.map(renderCard)}</ul>
              )}
            </section>
          );
        })}
      </div>

      {/* Zonas para cerrar arrastrando (solo visibles mientras se arrastra). */}
      {canUpdate && (
        <div className={`pipeline-drop${dragging ? ' pipeline-drop--visible' : ''}`} aria-hidden={!dragging}>
          <div className={`pipeline-drop__zone pipeline-drop__zone--won${dropTarget === 'won' ? ' pipeline-drop__zone--over' : ''}`} {...dropProps('won')}>
            <PartyPopper aria-hidden="true" /> Ganada
          </div>
          <div className={`pipeline-drop__zone pipeline-drop__zone--lost${dropTarget === 'lost' ? ' pipeline-drop__zone--over' : ''}`} {...dropProps('lost')}>
            <ThumbsDown aria-hidden="true" /> Perdida
          </div>
        </div>
      )}

      <Card
        title="Cerradas en el período"
        subtitle="Ganadas y perdidas según su fecha de cierre."
        actions={<Segmented label="Período" options={PERIODS} value={period} onChange={setPeriod} />}
        className="pipeline-closed"
      >
        <div className="pipeline-closed__grid">
          {[
            { key: 'won', title: 'Ganadas', icon: PartyPopper, rows: won },
            { key: 'lost', title: 'Perdidas', icon: ThumbsDown, rows: lost },
          ].map(({ key, title, icon: Icon, rows }) => (
            <section key={key} className={`pipeline-closed__group pipeline-closed__group--${key}`}>
              <header className="pipeline-closed__header">
                <h4>
                  <Icon aria-hidden="true" /> {title} <span className="pipeline-column__count">{stageSummary(key)?.count ?? 0}</span>
                </h4>
                <p className="pipeline-totals">
                  <TotalsLine totals={stageSummary(key)?.totals} weighted={false} />
                </p>
              </header>
              {closed.loading ? (
                <Skeleton height="48px" radius="10px" />
              ) : rows.length === 0 ? (
                <p className="pipeline-column__empty">Ninguna en este período.</p>
              ) : (
                <ul className="pipeline-closed__list">
                  {rows.map((opportunity) => (
                    <li key={opportunity.id} className="closed-item">
                      <div className="closed-item__main">
                        <span className="closed-item__title">{opportunity.title}</span>
                        <span className="closed-item__meta">
                          <Link to={`/clients/${opportunity.client.id}`}>{opportunity.client.name}</Link> · {formatDateOnly(opportunity.closedAt)}
                        </span>
                        {opportunity.lostReason && <span className="closed-item__reason">{opportunity.lostReason}</span>}
                      </div>
                      <span className="closed-item__amount">
                        {opportunity.estimatedAmount ? formatMoney(opportunity.estimatedAmount, opportunity.currencyCode) : '—'}
                      </span>
                      {opportunity.stage === 'won' && canCreateProject && !opportunity.client.isArchived && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={FolderPlus}
                          iconOnly
                          title="Crear proyecto con esta oportunidad"
                          aria-label={`Crear proyecto con ${opportunity.title}`}
                          onClick={() => setProjectFrom(projectFromOpportunity(opportunity, { canSeeFinancial: can('projects.financial') }))}
                        />
                      )}
                      {canUpdate && !opportunity.client.isArchived && (
                        <Button variant="ghost" size="sm" icon={RotateCcw} onClick={() => setMoveTarget(opportunity)}>
                          Reabrir
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </Card>

      <OpportunityFormModal
        state={formState}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />
      <MoveOpportunityModal
        opportunity={moveTarget}
        onClose={() => setMoveTarget(null)}
        onMove={(stage) => moveTo(moveTarget, stage)}
        onCloseOutcome={(outcome) => {
          setCloseState({ opportunity: moveTarget, outcome });
          setMoveTarget(null);
        }}
      />
      <CloseOpportunityModal
        state={closeState}
        onClose={() => setCloseState(null)}
        onSaved={() => {
          setCloseState(null);
          refresh();
        }}
      />
      <ProjectFormModal
        state={projectFrom ? { mode: 'create', initial: projectFrom } : null}
        onClose={() => setProjectFrom(null)}
        onSaved={() => setProjectFrom(null)}
      />
    </>
  );
}
