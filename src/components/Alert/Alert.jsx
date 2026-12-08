import { Info, X } from 'lucide-react';
import { ALERT_ICONS } from './alert-icons';
import './Alert.css';

/**
 * Mensaje en línea dentro de una página o formulario.
 * @param {'info'|'success'|'warning'|'danger'} tone
 * @param {() => void} onClose  Si se pasa, muestra el botón de cerrar.
 */
export function Alert({ tone = 'info', title, onClose, children }) {
  const Icon = ALERT_ICONS[tone] ?? Info;

  return (
    <div className={`alert alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon className="alert__icon" aria-hidden="true" />
      <div className="alert__content">
        {title && <p className="alert__title">{title}</p>}
        {children && <div className="alert__text">{children}</div>}
      </div>
      {onClose && (
        <button type="button" className="alert__close" onClick={onClose} aria-label="Cerrar aviso">
          <X aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
