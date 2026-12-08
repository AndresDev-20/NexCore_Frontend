import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Toast } from '../components/Toast/Toast';
import { MAX_TOASTS, TOAST_DURATION, ToastContext } from './toast-context';
import '../components/Toast/Toast.css';

const EXIT_MS = 220;

/**
 * Notificaciones flotantes.
 *   const toast = useToast();
 *   toast.success('Cliente creado');
 *   toast.error('No se pudo guardar', { title: 'Error' });
 *
 * El tiempo de cierre lo marca la barra de progreso (CSS): al pasar el ratón
 * se pausa, sin temporizadores en JavaScript.
 *
 * Capa superior: los modales (<dialog>) se dibujan en la "top layer" del
 * navegador, por encima de cualquier z-index. Para que un aviso se vea aunque
 * haya un modal abierto, el contenedor es un `popover` y se vuelve a mostrar
 * cada vez que llega un aviso (así queda encima del último modal abierto).
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const viewportRef = useRef(null);
  const lastToastId = toasts.at(-1)?.id;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof viewport.showPopover !== 'function') return;
    try {
      if (viewport.matches(':popover-open')) viewport.hidePopover();
      if (toasts.length > 0) viewport.showPopover();
    } catch {
      /* Navegador sin soporte de popover: se usa el z-index normal */
    }
  }, [toasts.length, lastToastId]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((current) => current.filter((t) => t.id !== id));
    }, EXIT_MS);
  }, []);

  const show = useCallback((tone, message, { title, duration } = {}) => {
    nextId.current += 1;
    const toast = {
      id: nextId.current,
      tone,
      title,
      message,
      duration: duration ?? TOAST_DURATION[tone] ?? 5000,
      leaving: false,
    };
    setToasts((current) => [...current, toast].slice(-MAX_TOASTS));
    return toast.id;
  }, []);

  const api = useMemo(
    () => ({
      info: (message, options) => show('info', message, options),
      success: (message, options) => show('success', message, options),
      warning: (message, options) => show('warning', message, options),
      error: (message, options) => show('danger', message, options),
      dismiss,
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          ref={viewportRef}
          className="toast-viewport"
          popover="manual"
          aria-live="polite"
          aria-relevant="additions"
        >
          {toasts.map((toast) => (
            <Toast key={toast.id} {...toast} onDismiss={() => dismiss(toast.id)} />
          ))}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}
