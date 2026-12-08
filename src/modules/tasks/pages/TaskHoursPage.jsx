import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { HoursSummaryCard } from '../components/HoursSummaryCard';
import { MyWeekCard } from '../components/MyWeekCard';
import { TimeEntryFormModal } from '../components/TimeEntryFormModal';
import { useTaskLookups } from '../hooks/useTaskLookups';

/**
 * Pestaña Horas: «Mis horas» de la semana (si el usuario está vinculado a un
 * colaborador) y los totales de los proyectos visibles.
 */
export function TaskHoursPage() {
  const { user: me, can } = useAuth();
  const { lookups } = useTaskLookups();
  const today = todayIn(me.company?.timezone);
  const canLog = can('tasks.update');
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState(null);
  const changed = () => setVersion((v) => v + 1);

  const linked = Boolean(lookups?.myEmployeeId);
  // Sin colaborador propio aún se pueden registrar horas de otros donde corresponda.
  const canLogForOthers = Boolean(lookups?.projects.some((p) => p.canLogForOthers));

  return (
    <>
      {lookups && !linked && (
        <Alert tone="info" title="Tu usuario no está vinculado a un colaborador">
          Por eso no tienes «Mis horas». Pide que te vinculen en Equipo.
          {canLog && canLogForOthers && ' Mientras tanto puedes registrar horas de tu equipo.'}
        </Alert>
      )}
      {lookups && !linked && canLog && canLogForOthers && (
        <div className="tsk-toolbar">
          <span />
          <Button icon={Plus} onClick={() => setForm({ mode: 'create' })}>
            Registrar horas
          </Button>
        </div>
      )}

      {linked && <MyWeekCard lookups={lookups} today={today} canLog={canLog} version={version} onChanged={changed} />}
      <HoursSummaryCard lookups={lookups} today={today} baseCurrency={me.company?.baseCurrency ?? 'COP'} version={version} />

      <TimeEntryFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          changed();
        }}
      />
    </>
  );
}
