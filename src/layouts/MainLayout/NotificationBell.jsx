import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../../api/notifications.api';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useToast } from '../../hooks/useToast';
import { errorMessage } from '../../utils/errors';
import { NotificationItem } from '../../modules/notifications/components/NotificationItem';
import { useUnreadCount } from '../../modules/notifications/hooks/useUnreadCount';
import { notificationPath } from '../../modules/notifications/notification-labels';
import './NotificationBell.css';

const PANEL_SIZE = 8;

/**
 * Campana del encabezado: contador de avisos sin leer y panel con los más
 * recientes. Al abrir un aviso se marca como leído y se va a su registro.
 */
export function NotificationBell() {
  const navigate = useNavigate();
  const toast = useToast();
  const { count } = useUnreadCount();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelId = useId();

  // Al abrir: los más recientes.
  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    listNotifications({ limit: PANEL_SIZE })
      .then(({ rows }) => active && setItems(rows))
      .catch((error) => {
        if (!active) return;
        setItems([]);
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los avisos' });
      });
    return () => {
      active = false;
    };
  }, [open, toast]);

  // Cerrar al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggle = () => {
    if (!open) setItems(null);
    setOpen((value) => !value);
  };

  const openItem = async (notification) => {
    setOpen(false);
    const path = notificationPath(notification.link);
    if (!notification.isRead) markNotificationRead(notification.id).catch(() => {});
    if (path) navigate(path);
  };

  const readAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((list) => list?.map((n) => ({ ...n, isRead: true })) ?? list);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudieron marcar los avisos' });
    }
  };

  const unread = count ?? 0;
  const label = unread === 0 ? 'Avisos: no tienes avisos sin leer' : `Avisos: ${unread} sin leer`;

  return (
    <div className={`ntf-bell${open ? ' ntf-bell--open' : ''}`} ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="ntf-bell__trigger"
        onClick={toggle}
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
      >
        <Bell aria-hidden="true" className={unread > 0 ? 'ntf-bell__icon--ring' : undefined} key={unread} />
        {unread > 0 && (
          <span className="ntf-bell__count" aria-hidden="true">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div id={panelId} className="ntf-bell__panel" role="dialog" aria-label="Avisos recientes">
          <header className="ntf-bell__header">
            <h2 className="ntf-bell__title">Avisos</h2>
            <button type="button" className="ntf-bell__action" onClick={readAll} disabled={unread === 0}>
              <CheckCheck aria-hidden="true" /> Marcar todas como leídas
            </button>
          </header>

          <div className="ntf-bell__list">
            {items === null ? (
              <div className="ntf-bell__loading">
                <Skeleton height="52px" radius="10px" />
                <Skeleton height="52px" radius="10px" />
              </div>
            ) : items.length === 0 ? (
              <p className="ntf-bell__empty">
                <Bell aria-hidden="true" />
                No tienes avisos todavía.
              </p>
            ) : (
              items.map((n) => <NotificationItem key={n.id} notification={n} onOpen={openItem} compact />)
            )}
          </div>

          <footer className="ntf-bell__footer">
            <Link to="/notifications" onClick={() => setOpen(false)}>
              Ver todos los avisos
            </Link>
          </footer>
        </div>
      )}
    </div>
  );
}
