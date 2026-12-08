import { CalendarX, Clock, FolderKanban, MapPin, Pencil, UserRound, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelCalendarEvent, getCalendarEvent } from '../../../api/calendar.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { dateInZone, timeInZone } from '../../../utils/dates';
import { EVENT_TYPES } from '../calendar-labels';

/** Cuándo es el evento, en la zona de la empresa. */
function whenText(event, timezone) {
  if (event.allDay) {
    return event.endDate && event.endDate !== event.startDate ? `Del ${formatDateOnly(event.startDate)} al ${formatDateOnly(event.endDate)} · todo el día` : `${formatDateOnly(event.startDate)} · todo el día`;
  }
  const day = formatDateOnly(dateInZone(event.startsAt, timezone));
  const start = timeInZone(event.startsAt, timezone);
  if (!event.endsAt) return `${day} · ${start}`;
  const endDay = dateInZone(event.endsAt, timezone);
  return endDay === dateInZone(event.startsAt, timezone) ? `${day} · ${start} a ${timeInZone(event.endsAt, timezone)}` : `${day} ${start} al ${formatDateOnly(endDay)} ${timeInZone(event.endsAt, timezone)}`;
}

/** Ver un evento; quien lo creó (o el superadministrador) lo edita o lo cancela. eventId: string | null */
export function EventModal({ eventId, onClose, onEdit, onChanged }) {
  return (
    <Modal open={Boolean(eventId)} onClose={onClose} title="Evento">
      {eventId && <EventView key={eventId} eventId={eventId} onClose={onClose} onEdit={onEdit} onChanged={onChanged} />}
    </Modal>
  );
}

function EventView({ eventId, onClose, onEdit, onChanged }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const timezone = me.company?.timezone ?? 'America/Bogota';
  const [state, setState] = useState({ event: null, error: null });
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    getCalendarEvent(eventId)
      .then((event) => active && setState({ event, error: null }))
      .catch((error) => active && setState({ event: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [eventId]);

  const { event, error } = state;
  if (error) {
    return (
      <Alert tone="danger" title="No se pudo abrir el evento">
        {error}
      </Alert>
    );
  }
  if (!event) return <Skeleton height="160px" radius="10px" />;

  const cancel = async () => {
    try {
      await cancelCalendarEvent(event.id);
      toast.success('El evento se canceló.');
      onChanged();
      onClose();
    } catch (err) {
      setConfirm(false);
      toast.error(errorMessage(err), { title: 'No se pudo cancelar' });
    }
  };

  return (
    <div className="cal-event">
      <div className="cal-event__badges">
        <Badge tone="primary">{EVENT_TYPES[event.type] ?? event.type}</Badge>
        <Badge tone={event.visibility === 'company' ? 'success' : 'neutral'}>{event.visibility === 'company' ? 'De empresa' : 'Privado'}</Badge>
        {event.isCancelled && <Badge tone="danger">Cancelado</Badge>}
      </div>
      <h3 className="cal-event__title">{event.title}</h3>
      <ul className="cal-event__facts">
        <li>
          <Clock aria-hidden="true" /> {whenText(event, timezone)}
        </li>
        {event.location && (
          <li>
            <MapPin aria-hidden="true" /> {event.location}
          </li>
        )}
        {event.project && (
          <li>
            <FolderKanban aria-hidden="true" /> <Link to={`/projects/${event.project.id}`}>{`${event.project.code} · ${event.project.name}`}</Link>
          </li>
        )}
        {event.client && (
          <li>
            <UserRound aria-hidden="true" /> <Link to={`/clients/${event.client.id}`}>{event.client.name}</Link>
          </li>
        )}
        <li>
          <Users aria-hidden="true" /> {event.createdBy?.fullName ?? '—'} (organiza){event.attendees.length ? `, ${event.attendees.map((a) => a.fullName).join(', ')}` : ''}
        </li>
      </ul>
      {event.description && <p className="cal-event__description">{event.description}</p>}

      {event.canEdit && (
        <div className="cal-event__actions">
          <Button variant="ghost" icon={CalendarX} onClick={() => setConfirm(true)}>
            Cancelar evento
          </Button>
          <Button icon={Pencil} onClick={() => onEdit(event)}>
            Editar
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirm}
        title="Cancelar evento"
        message={`"${event.title}" dejará de aparecer en el calendario. No se puede reabrir.`}
        confirmLabel="Cancelar evento"
        cancelLabel="Volver"
        tone="danger"
        onConfirm={cancel}
        onClose={() => setConfirm(false)}
      />
    </div>
  );
}
