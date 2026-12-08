import { createContext } from 'react';

export const ToastContext = createContext(null);

/** Máximo de notificaciones visibles a la vez. */
export const MAX_TOASTS = 4;

/** Duración por defecto (ms). Los errores duran más para poder leerlos. */
export const TOAST_DURATION = { info: 5000, success: 4000, warning: 6000, danger: 8000 };
