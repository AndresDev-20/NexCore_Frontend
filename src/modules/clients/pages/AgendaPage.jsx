import { AlarmClock, Briefcase, CalendarCheck2, CalendarClock, CalendarDays, CheckCircle2, Clock, UserRound } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { listActivities } from '../../../api/activities.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Select } from '../../../components/Form/Select';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { ACTIVITY_ICONS, activityTypeLabel } from '../client-labels';
import { CompleteActivityModal } from '../components/CompleteActivityModal';
import { RescheduleModal } from '../components/RescheduleModal';
import { useCrmOptions } from '../hooks/useCrmOptions';
import '../Agenda.css';

const LIMIT = 100;

const GROUPS = [
  { key: 'overdue', title: 'Vencidas', icon: AlarmClock, empty: 'Nada atrasado. ¡Bien!' },
  { key: 'today', title: 'Hoy', icon: CalendarCheck2, empty: 'No hay seguimientos para hoy.' },
  { key: 'week', title: 'Próximos 7 días', icon: CalendarDays, empty: 'Nada programado esta semana.' },
  { key: 'later', title: 'Más adelante', icon: CalendarClock, empty: 'Nada programado más adelante.' },
];

/** Fecha de calendario (AAAA-MM-DD) de un instante en la zona horaria de la empresa. */
function dateIn(iso, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(iso));
}

/** Pestaña Agenda: seguimientos sin completar agrupados por cuándo toca hacerlos. */
export function AgendaPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { users } = useCrmOptions();
  const canUpdate = can('clients.update');
  const timeZone = me.company?.timezone ?? 'America/Bogota';
  const timeFormatter = useMemo(
    () => new Intl.DateTimeFormat('es-CO', { timeZone, hour: 'numeric', minute: '2-digit' }),
    [timeZone]
  );

  const [assignee, setAssignee] = useState('me');
  const [refreshKey, setRefreshKey] = useState(0);
  const [open, setOpen] = useState({ rows: [], total: 0, loading: true });
  const [doneToday, setDoneToday] = useState([]);
  const [completing, setCompleting] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const assignedTo = assignee || undefined;

  useEffect(() => {
    let active = true;
    listActivities({ status: 'open', assignedTo, limit: LIMIT })
      .then(({ rows, meta }) => active && setOpen({ rows, total: meta.total, loading: false }))
      .catch((error) => {
        if (!active) return;
        setOpen({ rows: [], total: 0, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudo cargar la agenda' });
      });
    // Realizadas desde el inicio del día (hora local), para ver el avance.
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    listActivities({ status: 'done', assignedTo, from: startOfDay.toISOString(), limit: 50 })
      .then(({ rows }) => active && setDoneToday(rows))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [assignedTo, refreshKey, toast]);

  const groups = useMemo(() => {
    const today = todayIn(timeZone);
    const weekEnd = addDays(today, 7);
    const result = { overdue: [], today: [], week: [], later: [] };
    for (const activity of open.rows) {
      const day = dateIn(activity.scheduledAt, timeZone);
      if (activity.status === 'overdue') result.overdue.push(activity);
      else if (day === today) result.today.push(activity);
      else if (day <= weekEnd) result.week.push(activity);
      else result.later.push(activity);
    }
    return result;
  }, [open.rows, timeZone]);

  const assigneeOptions = [
    { value: 'me', label: 'Mis seguimientos' },
    { value: '', label: 'Todo el equipo' },
    ...users.filter((u) => u.id !== me.id).map((u) => ({ value: u.id, label: u.fullName })),
  ];

  const renderItem = (activity, index, groupKey) => {
    const Icon = ACTIVITY_ICONS[activity.type];
    const showDate = groupKey !== 'today';
    return (
      <li key={activity.id} className={`agenda-item agenda-item--${groupKey}`} style={{ '--i': index }}>
        <span className="agenda-item__when">
          <strong>{timeFormatter.format(new Date(activity.scheduledAt))}</strong>
          {showDate && <small>{formatDateTime(activity.scheduledAt).split(',')[0]}</small>}
        </span>
        <span className="agenda-item__icon" aria-hidden="true" title={activityTypeLabel(activity.type)}>
          <Icon />
        </span>
        <div className="agenda-item__body">
          <p className="agenda-item__subject">{activity.subject}</p>
          <p className="agenda-item__meta">
            <Link to={`/clients/${activity.client.id}`}>{activity.client.name}</Link>
            {activity.contact && (
              <span>
                <UserRound aria-hidden="true" />
                {activity.contact.fullName}
                {activity.contact.phone && (
                  <a href={`tel:${activity.contact.phone.replace(/\s/g, '')}`} className="agenda-item__phone">
                    {activity.contact.phone}
                  </a>
                )}
              </span>
            )}
            {activity.opportunity && (
              <span>
                <Briefcase aria-hidden="true" />
                {activity.opportunity.title}
              </span>
            )}
            {assignee !== 'me' && activity.assignedTo && (
              <span className="agenda-item__owner">{activity.assignedTo.id === me.id ? 'Tú' : activity.assignedTo.fullName}</span>
            )}
          </p>
          {activity.details && <p className="agenda-item__details">{activity.details}</p>}
        </div>
        {canUpdate && !activity.client.isArchived && (
          <div className="agenda-item__actions">
            <Button variant="ghost" size="sm" icon={Clock} onClick={() => setRescheduling(activity)}>
              Reprogramar
            </Button>
            <Button variant="secondary" size="sm" icon={CheckCircle2} onClick={() => setCompleting(activity)}>
              Completar
            </Button>
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      <div className="crm-toolbar">
        <div className="agenda-stats" aria-label="Resumen de la agenda">
          {GROUPS.map(({ key, title, icon: Icon }) => (
            <span key={key} className={`agenda-stat agenda-stat--${key}`}>
              <Icon aria-hidden="true" />
              <strong>{open.loading ? '…' : groups[key].length}</strong>
              {title}
            </span>
          ))}
          <span className="agenda-stat agenda-stat--done">
            <CheckCircle2 aria-hidden="true" />
            <strong>{doneToday.length}</strong>
            Hechas hoy
          </span>
        </div>
        <Select aria-label="Responsable" value={assignee} onChange={(e) => setAssignee(e.target.value)} options={assigneeOptions} />
      </div>

      {open.total > LIMIT && (
        <p className="pipeline-note">Se muestran los {LIMIT} seguimientos más próximos de {open.total}.</p>
      )}

      {open.loading ? (
        <Card>
          <Skeleton height="64px" radius="10px" />
        </Card>
      ) : open.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarCheck2}
            title={assignee === 'me' ? 'No tienes seguimientos pendientes' : 'No hay seguimientos pendientes'}
            description="Programa seguimientos desde la ficha de cada cliente (Seguimiento → Programar)."
          />
        </Card>
      ) : (
        <div className="agenda">
          {GROUPS.map(({ key, title, icon: Icon, empty }) => (
            <section key={key} className={`agenda-group agenda-group--${key}`} aria-label={title}>
              <h3 className="agenda-group__title">
                <Icon aria-hidden="true" />
                {title}
                <span className="agenda-group__count">{groups[key].length}</span>
              </h3>
              {groups[key].length === 0 ? (
                <p className="agenda-group__empty">{empty}</p>
              ) : (
                <ul className="agenda-group__list">{groups[key].map((activity, index) => renderItem(activity, index, key))}</ul>
              )}
            </section>
          ))}
        </div>
      )}

      <CompleteActivityModal
        activity={completing}
        onClose={() => setCompleting(null)}
        onSaved={() => {
          setCompleting(null);
          refresh();
        }}
      />
      <RescheduleModal
        activity={rescheduling}
        onClose={() => setRescheduling(null)}
        onSaved={() => {
          setRescheduling(null);
          refresh();
        }}
      />
    </>
  );
}
