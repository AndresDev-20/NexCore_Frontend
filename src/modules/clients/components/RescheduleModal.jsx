import { CalendarClock, CalendarDays, Sunrise } from 'lucide-react';
import { useState } from 'react';
import { updateActivity } from '../../../api/activities.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { localInputToIso, toLocalInputValue } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';

/** Fecha local a las 9:00 dentro de `days` días. */
function inDaysAtNine(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(9, 0, 0, 0);
  return date;
}

/** Reprogramar un seguimiento: atajos (mañana, en una semana) o fecha y hora exactas. */
export function RescheduleModal({ activity, onClose, onSaved }) {
  return (
    <Modal open={Boolean(activity)} onClose={onClose} size="sm" title="Reprogramar" description={activity?.subject}>
      {activity && <RescheduleForm key={activity.id} activity={activity} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function RescheduleForm({ activity, onCancel, onSaved }) {
  const toast = useToast();
  const [custom, setCustom] = useState(toLocalInputValue(inDaysAtNine(1)));
  const [busy, setBusy] = useState(null);
  const now = toLocalInputValue(new Date());

  const save = async (date, key) => {
    setBusy(key);
    try {
      await updateActivity(activity.id, { scheduledAt: date.toISOString() });
      toast.success(`Reprogramado para el ${formatDateTime(date)}.`);
      onSaved();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo reprogramar' });
      setBusy(null);
    }
  };

  const shortcuts = [
    { key: 'tomorrow', label: 'Mañana, 9:00 a. m.', icon: Sunrise, date: inDaysAtNine(1) },
    { key: 'week', label: 'En una semana, 9:00 a. m.', icon: CalendarDays, date: inDaysAtNine(7) },
  ];

  const customIso = localInputToIso(custom);
  const customValid = Boolean(customIso) && custom > now;

  return (
    <div className="reschedule">
      <p className="reschedule__current">Programado para el {formatDateTime(activity.scheduledAt)}</p>
      {shortcuts.map(({ key, label, icon: Icon, date }, index) => (
        <button
          key={key}
          type="button"
          className="reschedule__option"
          style={{ '--i': index }}
          disabled={Boolean(busy)}
          data-autofocus={index === 0 ? true : undefined}
          onClick={() => save(date, key)}
        >
          <Icon aria-hidden="true" />
          <span>{label}</span>
          <small>{formatDateTime(date)}</small>
        </button>
      ))}
      <div className="reschedule__custom">
        <Input
          label="Otra fecha y hora"
          type="datetime-local"
          min={now}
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          error={custom && !customValid ? 'Elige una fecha y hora futuras' : undefined}
        />
        <Button icon={CalendarClock} disabled={!customValid || Boolean(busy)} loading={busy === 'custom'} onClick={() => save(new Date(customIso), 'custom')}>
          Reprogramar
        </Button>
      </div>
      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={Boolean(busy)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
