import { formatDateTime } from '../../../utils/format';
import { notificationType, timeAgo } from '../notification-labels';
import '../Notifications.css';

/**
 * Un aviso: ícono por tipo, título, detalle, quién y cuándo, y el punto de
 * "sin leer". Es un botón: al activarlo, quien lo usa lo marca y navega.
 */
export function NotificationItem({ notification, onOpen, compact = false }) {
  const type = notificationType(notification.type);
  const Icon = type.icon;
  return (
    <button
      type="button"
      className={`ntf-item${notification.isRead ? '' : ' ntf-item--unread'}${compact ? ' ntf-item--compact' : ''}`}
      onClick={() => onOpen(notification)}
    >
      <span className={`ntf-item__icon ntf-item__icon--${type.tone}`} aria-hidden="true">
        <Icon />
      </span>
      <span className="ntf-item__text">
        <span className="ntf-item__title">{notification.title}</span>
        {notification.body && <span className="ntf-item__body">{notification.body}</span>}
        <span className="ntf-item__meta">
          <time dateTime={notification.createdAt} title={formatDateTime(notification.createdAt)}>
            {timeAgo(notification.createdAt)}
          </time>
          {notification.actor && <span> · {notification.actor.fullName}</span>}
          {!compact && <span> · {type.label}</span>}
        </span>
      </span>
      {!notification.isRead && <span className="ntf-item__dot" aria-label="Sin leer" />}
    </button>
  );
}
