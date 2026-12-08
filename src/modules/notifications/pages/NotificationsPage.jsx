import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { NOTIFICATIONS_CHANGED, listNotifications, markAllNotificationsRead, markNotificationRead } from '../../../api/notifications.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { NotificationItem } from '../components/NotificationItem';
import { notificationPath } from '../notification-labels';
import '../Notifications.css';

const PAGE_SIZE = 20;
const VIEWS = [
  { value: 'all', label: 'Todos' },
  { value: 'unread', label: 'Sin leer' },
];

/** Todos los avisos del usuario, con filtro de no leídos. Cada uno lleva a su registro. */
export function NotificationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [view, setView] = useState('all');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], meta: null });
  const key = `${view}|${page}|${version}`;

  useEffect(() => {
    let active = true;
    listNotifications({ page, limit: PAGE_SIZE, ...(view === 'unread' ? { unread: true } : {}) })
      .then(({ rows, meta }) => active && setState({ key, rows, meta }))
      .catch((error) => {
        if (!active) return;
        setState({ key, rows: [], meta: null });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los avisos' });
      });
    return () => {
      active = false;
    };
  }, [view, page, key, toast]);

  // Si la campana marca avisos, la página se actualiza.
  useEffect(() => {
    const refresh = () => setVersion((v) => v + 1);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
  }, []);

  const loading = state.key !== key;
  const { rows, meta } = state;

  const open = (notification) => {
    const path = notificationPath(notification.link);
    if (!notification.isRead) markNotificationRead(notification.id).catch(() => {});
    if (path) navigate(path);
  };

  const readAll = async () => {
    try {
      const updated = await markAllNotificationsRead();
      toast.success(updated === 1 ? 'Marcaste 1 aviso como leído.' : `Marcaste ${updated} avisos como leídos.`);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudieron marcar los avisos' });
    }
  };

  return (
    <div className="ntf-page">
      <div className="ntf-page__toolbar">
        <Segmented
          label="Filtrar avisos"
          options={VIEWS.map((v) => (v.value === 'unread' && meta ? { ...v, label: `Sin leer (${meta.unread})` } : v))}
          value={view}
          onChange={(value) => {
            setPage(1);
            setView(value);
          }}
        />
        <div className="ntf-page__actions">
          <Link to="/notifications/preferences" className="ntf-page__prefs-link">
            <SlidersHorizontal aria-hidden="true" /> Preferencias
          </Link>
          <Button variant="secondary" icon={CheckCheck} onClick={readAll} disabled={!meta || meta.unread === 0}>
            Marcar todas como leídas
          </Button>
        </div>
      </div>

      <Card flush>
        {loading ? (
          <div className="ntf-page__list">
            <Skeleton height="64px" radius="10px" />
            <Skeleton height="64px" radius="10px" />
            <Skeleton height="64px" radius="10px" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Bell}
            title={view === 'unread' ? 'No tienes avisos sin leer' : 'Aún no tienes avisos'}
            description="Aquí llegan las tareas que te asignan, los comentarios en tus tareas, las invitaciones, los recordatorios de vencimientos y renovaciones y las alertas de licencias e instalaciones. En Preferencias eliges cuáles recibir y si también por correo."
          />
        ) : (
          <>
            <div className="ntf-page__list">
              {rows.map((n) => (
                <NotificationItem key={n.id} notification={n} onOpen={open} />
              ))}
            </div>
            {meta && meta.totalPages > 1 && (
              <div className="ntf-page__pager">
                <Button variant="ghost" size="sm" onClick={() => setPage((p) => p - 1)} disabled={!meta.hasPrevPage}>
                  Anteriores
                </Button>
                <span className="tabular-nums">
                  Página {meta.page} de {meta.totalPages}
                </span>
                <Button variant="ghost" size="sm" onClick={() => setPage((p) => p + 1)} disabled={!meta.hasNextPage}>
                  Siguientes
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
