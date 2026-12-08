import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { createElement, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getCalendar, getCalendarLookups } from '../../../api/calendar.api';
import { getDocumentLookups } from '../../../api/lookups.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, mondayOf, timeInZone, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { EventFormModal } from '../components/EventFormModal';
import { EventModal } from '../components/EventModal';
import { MINE_SOURCES, SOURCES, SOURCE_ORDER, itemPath } from '../calendar-labels';
import '../Calendar.css';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MAX_PER_DAY = 3;

const lastDayOf = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
const shiftMonth = (ym, delta) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

/**
 * Calendario unificado: lo que cada uno puede ver de todos los módulos, por
 * mes (agenda en el celular), con filtro por fuente y "solo lo mío". Los
 * eventos propios se crean, ven, editan y cancelan aquí.
 */
export function CalendarPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const timezone = me.company?.timezone ?? 'America/Bogota';
  const today = todayIn(timezone);
  const month = /^\d{4}-\d{2}$/.test(searchParams.get('month') ?? '') ? searchParams.get('month') : today.slice(0, 7);
  const openEventId = searchParams.get('event');

  const [mine, setMine] = useState(false);
  const [hidden, setHidden] = useState([]); // fuentes ocultas por el usuario
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ key: null, data: null });
  const [lookups, setLookups] = useState(null);
  const [form, setForm] = useState(null);

  // Semanas completas que cubren el mes.
  const first = `${month}-01`;
  const start = mondayOf(first);
  const end = addDays(mondayOf(lastDayOf(month)), 6);
  const key = `${start}|${end}|${mine}|${version}`;

  useEffect(() => {
    let active = true;
    getCalendar({ from: start, to: end, ...(mine ? { mine: true } : {}) })
      .then((data) => active && setState({ key, data }))
      .catch((error) => {
        if (!active) return;
        setState({ key, data: null });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el calendario' });
      });
    return () => {
      active = false;
    };
  }, [start, end, mine, key, toast]);

  // Listas del formulario de eventos (usuarios para invitar; clientes y proyectos visibles).
  useEffect(() => {
    let active = true;
    Promise.all([getCalendarLookups(), getDocumentLookups().catch(() => ({ clients: [], projects: [] }))])
      .then(([cal, docs]) => active && setLookups({ users: cal.users, clients: docs.clients, projects: docs.projects }))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loading = state.key !== key;
  const data = state.data;
  const available = (data?.available ?? []).filter((s) => !mine || MINE_SOURCES.includes(s));

  // Ítems visibles, repartidos por día (los eventos de varios días ocupan cada día).
  const byDay = useMemo(() => {
    const map = new Map();
    for (const item of data?.items ?? []) {
      if (hidden.includes(item.source)) continue;
      const last = item.endDate && item.endDate > item.date ? item.endDate : item.date;
      for (let d = item.date; d <= last; d = addDays(d, 1)) map.set(d, [...(map.get(d) ?? []), item]);
    }
    return map;
  }, [data, hidden]);

  const days = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const agendaDays = [...byDay.keys()].filter((d) => d.slice(0, 7) === month).sort();

  const setParam = (name, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(name, value);
    else next.delete(name);
    setSearchParams(next, { replace: true });
  };

  const openItem = (item) => {
    if (item.source === 'events') setParam('event', item.id);
    else {
      const path = itemPath(item);
      if (path) navigate(path);
    }
  };

  const toggleSource = (source) => setHidden((list) => (list.includes(source) ? list.filter((s) => s !== source) : [...list, source]));

  const itemButton = (item, day) => {
    const source = SOURCES[item.source];
    const overdue = item.meta?.isOverdue;
    return (
      <button
        type="button"
        key={`${item.key}:${day}`}
        className={`cal-item cal-item--${source.tone}${overdue ? ' cal-item--overdue' : ''}`}
        onClick={() => openItem(item)}
        title={`${source.label}: ${item.title}`}
      >
        {!item.allDay && item.startsAt && <span className="cal-item__time tabular-nums">{timeInZone(item.startsAt, timezone)}</span>}
        <span className="cal-item__title">{item.title}</span>
      </button>
    );
  };

  return (
    <div className="cal-page">
      <header className="cal-page__header">
        <div>
          <h2 className="cal-page__title">Calendario</h2>
          <p className="cal-page__subtitle">Entregas, vencimientos, renovaciones, tareas, seguimientos y reuniones en un solo lugar.</p>
        </div>
        <Button icon={Plus} onClick={() => setForm({ mode: 'create' })} disabled={!lookups}>
          Nuevo evento
        </Button>
      </header>

      <div className="cal-toolbar">
        <div className="cal-toolbar__nav">
          <Button variant="ghost" size="sm" iconOnly icon={ChevronLeft} aria-label="Mes anterior" onClick={() => setParam('month', shiftMonth(month, -1))} />
          <h3 className="cal-toolbar__month">
            {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}
          </h3>
          <Button variant="ghost" size="sm" iconOnly icon={ChevronRight} aria-label="Mes siguiente" onClick={() => setParam('month', shiftMonth(month, 1))} />
          <Button variant="ghost" size="sm" onClick={() => setParam('month', '')} disabled={month === today.slice(0, 7)}>
            Hoy
          </Button>
        </div>
        <label className="cal-toolbar__mine">
          <Switch checked={mine} onChange={setMine} label="Solo lo mío" />
          <span>Solo lo mío</span>
        </label>
      </div>

      {available.length > 0 && (
        <div className="cal-sources" role="group" aria-label="Fuentes del calendario">
          {SOURCE_ORDER.filter((s) => available.includes(s)).map((s) => {
            const on = !hidden.includes(s);
            return (
              <button key={s} type="button" className={`cal-source cal-source--${SOURCES[s].tone}${on ? '' : ' cal-source--off'}`} aria-pressed={on} onClick={() => toggleSource(s)}>
                {createElement(SOURCES[s].icon, { 'aria-hidden': true })}
                {SOURCES[s].label}
              </button>
            );
          })}
        </div>
      )}

      <Card flush>
        <div className="cal-grid" aria-busy={loading}>
          {WEEKDAYS.map((d) => (
            <div key={d} className="cal-grid__weekday">
              {d}
            </div>
          ))}
          {days.map((day) => {
            const items = byDay.get(day) ?? [];
            const outside = day.slice(0, 7) !== month;
            return (
              <div key={day} className={`cal-grid__day${outside ? ' cal-grid__day--outside' : ''}${day === today ? ' cal-grid__day--today' : ''}`}>
                <button type="button" className="cal-grid__date" onClick={() => setForm({ mode: 'create', date: day })} title="Nuevo evento este día" disabled={!lookups}>
                  {Number(day.slice(8))}
                </button>
                {!loading && (
                  <div className="cal-grid__items">
                    {items.slice(0, MAX_PER_DAY).map((item) => itemButton(item, day))}
                    {items.length > MAX_PER_DAY && (
                      <span className="cal-grid__more" title={items.slice(MAX_PER_DAY).map((i) => i.title).join('\n')}>
                        +{items.length - MAX_PER_DAY} más
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="cal-agenda">
          {loading ? (
            <Skeleton height="160px" radius="10px" />
          ) : agendaDays.length === 0 ? (
            <EmptyState icon={CalendarDays} title="Nada en este mes" description={mine ? 'Con «Solo lo mío» se ven tus eventos, tareas y seguimientos.' : undefined} />
          ) : (
            agendaDays.map((day) => (
              <section key={day} className={`cal-agenda__day${day === today ? ' cal-agenda__day--today' : ''}`}>
                <h4 className="cal-agenda__date">{formatDateOnly(day)}</h4>
                <div className="cal-grid__items">{byDay.get(day).map((item) => itemButton(item, day))}</div>
              </section>
            ))
          )}
        </div>
      </Card>

      <EventModal
        eventId={openEventId}
        onClose={() => setParam('event', '')}
        onEdit={(event) => {
          setParam('event', '');
          setForm({ mode: 'edit', event });
        }}
        onChanged={() => setVersion((v) => v + 1)}
      />
      <EventFormModal
        state={form}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={(saved) => {
          setForm(null);
          setVersion((v) => v + 1);
          setParam('event', saved.id);
        }}
      />
    </div>
  );
}
