import { X } from 'lucide-react';
import { ALERT_ICONS } from '../Alert/alert-icons';

/** Una notificación. La crea y la retira ToastProvider. */
export function Toast({ tone, title, message, duration, leaving, onDismiss }) {
  const Icon = ALERT_ICONS[tone];

  return (
    <div
      className={`toast toast--${tone}${leaving ? ' toast--leaving' : ''}`}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      <Icon className="toast__icon" aria-hidden="true" />
      <div className="toast__content">
        {title && <p className="toast__title">{title}</p>}
        <p className="toast__message">{message}</p>
      </div>
      <button type="button" className="toast__close" onClick={onDismiss} aria-label="Cerrar">
        <X aria-hidden="true" />
      </button>
      {/* Al terminar esta animación, la notificación se cierra sola. */}
      <span
        className="toast__progress"
        style={{ '--toast-duration': `${duration}ms` }}
        onAnimationEnd={onDismiss}
        aria-hidden="true"
      />
    </div>
  );
}
