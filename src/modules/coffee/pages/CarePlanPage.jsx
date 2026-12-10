import { CalendarClock, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { deleteCarePlan, listCarePlans, updateCarePlan } from '../../../api/coffee.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { CarePlanFormModal } from '../components/CarePlanFormModal';
import { InvestmentFormModal } from '../components/InvestmentFormModal';
import { ACTIVITY_TYPES, DUE_STATUSES, dueText, intervalText } from '../coffee-labels';

const GROUPS = [
  { status: 'overdue', title: 'Vencidas', description: 'Ya se pasó la fecha' },
  { status: 'soon', title: 'Pronto', description: 'En los próximos 15 días' },
  { status: 'ok', title: 'Al día', description: 'Todavía falta' },
  { status: 'inactive', title: 'Pausadas', description: 'No avisan' },
];

/**
 * Plan de labores de NexCoffe (Fase 34): cada cuánto toca abonar, limpiar,
 * fumigar… La próxima fecha sale de la última vez que se registró esa labor
 * (en el lote o en toda la finca). «Ya la hice» abre la inversión con la
 * labor y el lote puestos.
 */
export function CarePlanPage() {
  const { can } = useAuth();
  const toast = useToast();
  const { lookups, celebrate } = useOutletContext();
  const canManage = can('coffee.manage');
  const canInvest = can('coffee.invest');

  const [includeInactive, setIncludeInactive] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], error: null });
  const [formState, setFormState] = useState(null);
  const [investState, setInvestState] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const key = `${includeInactive}|${refreshKey}`;
  useEffect(() => {
    let active = true;
    listCarePlans(includeInactive ? { includeInactive: true } : {})
      .then((rows) => active && setState({ key, rows, error: null }))
      .catch((error) => active && setState({ key, rows: [], error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [key, includeInactive]);

  const loading = state.key !== key;
  const refresh = () => setRefreshKey((k) => k + 1);

  const toggle = async (plan) => {
    setBusyId(plan.id);
    try {
      await updateCarePlan(plan.id, { isActive: !plan.isActive });
      toast.success(plan.isActive ? 'Labor pausada: ya no avisa.' : 'Labor activa otra vez.');
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar' });
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    try {
      await deleteCarePlan(deleting.id);
      toast.success('La labor salió del plan.');
      setDeleting(null);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar' });
    }
  };

  return (
    <>
      <div className="coffee-toolbar">
        <label className="coffee-toolbar__switch">
          <Switch checked={includeInactive} onChange={setIncludeInactive} label="Ver también las pausadas" />
          <span>Ver pausadas</span>
        </label>
        {canManage && (
          <Button icon={Plus} onClick={() => setFormState({})}>
            Nueva labor
          </Button>
        )}
      </div>

      {state.error && !loading ? (
        <Alert tone="danger" title="No se pudo cargar el plan">
          {state.error}
        </Alert>
      ) : loading ? (
        <Skeleton height="240px" />
      ) : state.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarClock}
            title="Arma el plan de labores"
            description="Por ejemplo: abono cada 4 meses, limpia cada 3 meses, fumigación contra broca cada 6 meses. Te avisamos cuando se acerque cada una, también en el Calendario."
            action={canManage ? <Button icon={Plus} onClick={() => setFormState({})}>Nueva labor</Button> : undefined}
          />
        </Card>
      ) : (
        GROUPS.map((group) => {
          const rows = state.rows.filter((r) => r.dueStatus === group.status);
          if (!rows.length) return null;
          return (
            <Card key={group.status} title={`${group.title} · ${rows.length}`} subtitle={group.description}>
              <ul className="coffee-labors">
                {rows.map((labor, index) => {
                  const activity = ACTIVITY_TYPES[labor.activityType];
                  return (
                    <li key={labor.id} className={`coffee-labor coffee-labor--${labor.dueStatus}`} style={{ '--i': index }}>
                      <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
                        <activity.icon />
                      </span>
                      <span className="coffee-labor__text">
                        <strong>
                          {activity.label} · {labor.lot?.name ?? 'Toda la finca'}
                        </strong>
                        <small>
                          {intervalText(labor.intervalValue, labor.intervalUnit)} · {labor.lastDone ? `última ${formatDateOnly(labor.lastDone)}` : 'sin registros aún'}
                          {labor.notes ? ` · ${labor.notes}` : ''}
                        </small>
                      </span>
                      {labor.isActive ? (
                        <span className="coffee-labor__due">
                          <Badge tone={DUE_STATUSES[labor.dueStatus].tone} dot>
                            {dueText(labor.daysLeft)}
                          </Badge>
                          <small className="tabular-nums">{formatDateOnly(labor.nextDue)}</small>
                        </span>
                      ) : (
                        <Badge tone="neutral">Pausada</Badge>
                      )}
                      <span className="coffee-labor__actions">
                        {canInvest && labor.isActive && (
                          <Button size="sm" variant={labor.dueStatus === 'ok' ? 'ghost' : 'primary'} onClick={() => setInvestState({ activityType: labor.activityType, lotId: labor.lot?.id })}>
                            Ya la hice
                          </Button>
                        )}
                        {canManage && (
                          <>
                            <Button size="sm" variant="ghost" icon={Pencil} aria-label="Editar" title="Editar" onClick={() => setFormState({ plan: labor })} />
                            <Button size="sm" variant="ghost" icon={labor.isActive ? Pause : Play} aria-label={labor.isActive ? 'Pausar' : 'Activar'} title={labor.isActive ? 'Pausar' : 'Activar'} loading={busyId === labor.id} onClick={() => toggle(labor)} />
                            <Button size="sm" variant="ghost" icon={Trash2} aria-label="Quitar del plan" title="Quitar del plan" onClick={() => setDeleting(labor)} />
                          </>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          );
        })
      )}

      <CarePlanFormModal
        state={formState}
        lots={lookups?.lots ?? []}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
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
        open={Boolean(deleting)}
        title="¿Quitar esta labor del plan?"
        message="Solo sale del plan; las inversiones que ya registraste no cambian. Si solo quieres que deje de avisar, mejor páusala."
        confirmLabel="Quitar del plan"
        tone="danger"
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
