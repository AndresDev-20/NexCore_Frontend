import { ArrowLeft, CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { deleteLot, getLot, listCarePlans } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';
import { CoffeePlant } from '../components/CoffeePlant';
import { InvestmentFormModal } from '../components/InvestmentFormModal';
import { InvestmentsTable } from '../components/InvestmentsTable';
import { LotFormModal } from '../components/LotFormModal';
import { ACTIVITY_TYPES, DUE_STATUSES, LOT_STATUSES, STAGES, ageText, dueText, harvestText, intervalText } from '../coffee-labels';

/** Ficha de un lote (Fase 34): su mata, sus datos, lo invertido, su plan de labores y su historia. */
export function LotDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { lookups, reloadLookups, celebrate } = useOutletContext();
  const canManage = can('coffee.manage');
  const canInvest = can('coffee.invest');

  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ key: null, lot: null, plans: [], error: null });
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [investState, setInvestState] = useState(null);

  const key = `${id}|${refreshKey}`;
  useEffect(() => {
    let active = true;
    Promise.all([getLot(id), listCarePlans({ lotId: id })])
      .then(([lot, plans]) => active && setState({ key, lot, plans, error: null }))
      .catch((error) => active && setState({ key, lot: null, plans: [], error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [key, id]);

  const loading = state.key !== key;
  const lot = loading ? null : state.lot;
  const currency = lookups?.baseCurrency ?? 'COP';
  const refresh = () => setRefreshKey((k) => k + 1);

  const remove = async () => {
    try {
      await deleteLot(lot.id);
      toast.success(`${lot.name} se eliminó.`);
      reloadLookups();
      navigate('/coffee/lots');
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar' });
      setDeleting(false);
    }
  };

  if (!loading && state.error) {
    return (
      <Alert tone="danger" title="No se pudo cargar el lote">
        {state.error} <Link to="/coffee/lots">Volver a los lotes</Link>
      </Alert>
    );
  }
  if (!lot) return <Skeleton height="320px" />;

  const stage = STAGES[lot.age.stage];
  const empty = lot.invested.count === 0 && state.plans.length === 0;

  return (
    <>
      <div className="coffee-toolbar">
        <Link className="coffee-link coffee-link--back" to="/coffee/lots">
          <ArrowLeft aria-hidden="true" /> Lotes
        </Link>
        <div className="coffee-actions">
          {canManage && (
            <Button variant="ghost" icon={Pencil} onClick={() => setEditOpen(true)}>
              Editar
            </Button>
          )}
          {canManage && empty && (
            <Button variant="ghost" icon={Trash2} onClick={() => setDeleting(true)}>
              Eliminar
            </Button>
          )}
          {canInvest && lot.status !== 'retired' && (
            <Button icon={Plus} onClick={() => setInvestState({ lotId: lot.id })} disabled={!lookups}>
              Registrar gasto o inversión
            </Button>
          )}
        </div>
      </div>

      <section className="coffee-hero">
        <div className="coffee-hero__plant">
          <CoffeePlant progress={lot.age.progress} stage={lot.age.stage} size={200} />
        </div>
        <div className="coffee-hero__text">
          <p className="coffee-hero__eyebrow">
            {lot.code} · {lot.variety}
            {lot.location ? ` · ${lot.location}` : ''}
          </p>
          <h3 className="coffee-hero__name">{lot.name}</h3>
          <p className="coffee-hero__stage">
            {lot.status === 'active' ? <Badge tone={stage.tone} dot>{stage.label}</Badge> : <Badge tone={LOT_STATUSES[lot.status].tone}>{LOT_STATUSES[lot.status].label}</Badge>}
            <span>
              {ageText(lot.age)} sembrado · {harvestText(lot.age)}
            </span>
          </p>
          <div className="coffee-progress coffee-progress--large" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={lot.age.progress} aria-label="Camino a la primera cosecha">
            <span style={{ '--value': `${lot.age.progress}%` }} />
          </div>
          <p className="coffee-hero__milestones">
            <span>Siembra · {formatDateOnly(lot.plantedOn)}</span>
            <span>{lot.age.progress} %</span>
            <span>Primera cosecha · {formatDateOnly(lot.age.firstHarvestDate)}</span>
          </p>
        </div>
      </section>

      <dl className="coffee-facts">
        <div>
          <dt>Árboles</dt>
          <dd className="tabular-nums">{lot.trees.toLocaleString('es-CO')}</dd>
        </div>
        <div>
          <dt>Área</dt>
          <dd className="tabular-nums">{lot.areaHectares ? `${Number(lot.areaHectares).toLocaleString('es-CO')} ha` : '—'}</dd>
        </div>
        <div>
          <dt>Invertido</dt>
          <dd className="tabular-nums">{formatMoney(lot.invested.total, currency)}</dd>
          <small>
            {formatMoney(lot.invested.direct, currency)} directo + {formatMoney(lot.invested.farmShare, currency)} de toda la finca
          </small>
        </div>
        <div>
          <dt>Por árbol</dt>
          <dd className="tabular-nums">{formatMoney(lot.invested.perTree, currency)}</dd>
        </div>
      </dl>

      {lot.notes && <Alert tone="info">{lot.notes}</Alert>}

      <Card title="Plan de labores del lote" subtitle="Incluye lo registrado para toda la finca" actions={<Link className="coffee-link" to="/coffee/care">Ver el plan</Link>}>
        {state.plans.length ? (
          <ul className="coffee-labors">
            {state.plans.map((labor, index) => {
              const activity = ACTIVITY_TYPES[labor.activityType];
              return (
                <li key={labor.id} className={`coffee-labor coffee-labor--${labor.dueStatus}`} style={{ '--i': index }}>
                  <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
                    <activity.icon />
                  </span>
                  <span className="coffee-labor__text">
                    <strong>{activity.label}</strong>
                    <small>{intervalText(labor.intervalValue, labor.intervalUnit)} · {labor.lastDone ? `última ${formatDateOnly(labor.lastDone)}` : 'sin registros aún'}</small>
                  </span>
                  <span className="coffee-labor__due">
                    <Badge tone={DUE_STATUSES[labor.dueStatus].tone} dot>{dueText(labor.daysLeft)}</Badge>
                    <small className="tabular-nums">{formatDateOnly(labor.nextDue)}</small>
                  </span>
                  {canInvest && labor.dueStatus !== 'ok' && (
                    <Button size="sm" variant="ghost" onClick={() => setInvestState({ lotId: lot.id, activityType: labor.activityType })}>
                      Ya la hice
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="coffee-muted">
            <CalendarClock aria-hidden="true" /> Este lote no tiene labores en el plan. {canManage && <Link to="/coffee/care">Agrégalas en el plan de labores.</Link>}
          </p>
        )}
      </Card>

      <InvestmentsTable lotId={lot.id} title="Inversiones del lote" refreshKey={refreshKey} lookups={lookups} onChanged={refresh} hideLot />

      <AuditHistoryCard entityType="coffee_lot" entityId={lot.id} />

      <LotFormModal
        open={editOpen}
        lot={lot}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          setEditOpen(false);
          reloadLookups();
          refresh();
        }}
      />
      <InvestmentFormModal
        state={investState}
        lookups={lookups}
        onClose={() => setInvestState(null)}
        onSaved={() => {
          setInvestState(null);
          celebrate();
          refresh();
        }}
      />
      <ConfirmDialog
        open={deleting}
        title={`¿Eliminar ${lot.name}?`}
        message="El lote no tiene inversiones ni labores, así que se elimina del todo. Si solo dejó de cultivarse, mejor márcalo como retirado."
        confirmLabel="Eliminar lote"
        tone="danger"
        onConfirm={remove}
        onClose={() => setDeleting(false)}
      />
    </>
  );
}
