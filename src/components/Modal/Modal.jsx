import { X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import './Modal.css';

/**
 * Ventana modal basada en <dialog> nativo:
 * - El navegador bloquea el resto de la página y mantiene el foco dentro.
 * - Escape y clic en el fondo llaman a onClose (salvo `dismissible={false}`,
 *   útil mientras se guarda).
 * - Animación de entrada y de salida.
 *
 * @param {boolean} open
 * @param {() => void} onClose
 * @param {'sm'|'md'|'lg'} size
 * @param {import('react').ReactNode} footer  Botones de acción.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  footer,
  dismissible = true,
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  // Abrir / cerrar el <dialog> según `open`, con animación de salida.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (open && !dialog.open) {
      dialog.classList.remove('modal--closing');
      dialog.showModal();
      document.body.style.overflow = 'hidden';
      // Foco inicial: el elemento marcado con data-autofocus o el primer campo del cuerpo.
      const target = dialog.querySelector(
        '[data-autofocus], .modal__body input:not([disabled]), .modal__body select:not([disabled]), .modal__body textarea:not([disabled])'
      );
      target?.focus();
      return undefined;
    }

    if (!open && dialog.open) {
      dialog.classList.add('modal--closing');
      const finish = () => {
        dialog.classList.remove('modal--closing');
        dialog.close();
        document.body.style.overflow = '';
      };
      dialog.addEventListener('animationend', finish, { once: true });
      // Respaldo si las animaciones están desactivadas (prefers-reduced-motion).
      const timer = window.setTimeout(finish, 300);
      return () => {
        window.clearTimeout(timer);
        dialog.removeEventListener('animationend', finish);
      };
    }
    return undefined;
  }, [open]);

  // Si el componente se desmonta abierto, liberar el scroll.
  useEffect(() => () => {
    document.body.style.overflow = '';
  }, []);

  const handleCancel = (event) => {
    // Escape: el navegador cerraría sin animación; lo controlamos nosotros.
    event.preventDefault();
    if (dismissible) onClose?.();
  };

  const handleClick = (event) => {
    // Un clic directamente sobre <dialog> (y no sobre su contenido) es el fondo.
    if (event.target === dialogRef.current && dismissible) onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className={`modal modal--${size}`}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClick={handleClick}
    >
      <div className="modal__panel">
        <header className="modal__header">
          <div className="modal__heading">
            {title && (
              <h2 id={titleId} className="modal__title">
                {title}
              </h2>
            )}
            {description && (
              <p id={descriptionId} className="modal__description">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <button type="button" className="modal__close" onClick={onClose} aria-label="Cerrar">
              <X aria-hidden="true" />
            </button>
          )}
        </header>

        <div className="modal__body">{children}</div>

        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </dialog>
  );
}
