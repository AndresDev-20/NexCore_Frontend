import axios from 'axios';
import { endRequest, startRequest } from './activity';

/**
 * Cliente HTTP único de NexCore.
 *
 * Sesión:
 * - El access token vive SOLO en memoria (nunca en localStorage): un script
 *   malicioso no puede robarlo del almacenamiento del navegador.
 * - El refresh token está en una cookie httpOnly que el navegador envía solo
 *   a /auth/* (withCredentials).
 * - Si una petición responde TOKEN_EXPIRED, se renueva la sesión una sola vez
 *   (aunque fallen varias peticiones a la vez) y se reintenta la petición.
 * - Si la renovación falla, se avisa a AuthProvider para enviar al login.
 *
 * Todos los errores llegan como ApiError: { status, code, message, details }.
 */
export class ApiError extends Error {
  constructor({ status = 0, code = 'NETWORK_ERROR', message, details, debug } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    // Detalle técnico de errores 500. El backend solo lo envía fuera de producción.
    this.debug = debug;
  }
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4001/api/v1',
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: 'application/json' },
});

/* ------------------------------------------------------------------ */
/* Estado de la sesión en memoria                                      */
/* ------------------------------------------------------------------ */

let accessToken = null;
let refreshPromise = null;
let onSessionExpired = () => {};

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

/** AuthProvider registra aquí qué hacer cuando la sesión no se puede renovar. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function requestRefresh() {
  const response = await http.post('/auth/refresh', null, { skipAuthRefresh: true });
  return response.data.data;
}

/**
 * Renueva la sesión con la cookie. Si varias peticiones lo piden a la vez,
 * todas esperan la MISMA petición (el backend rota el token en cada uso).
 */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        return await requestRefresh();
      } catch (error) {
        // Otra pestaña acaba de renovar: la cookie nueva ya está en el navegador.
        if (error.code === 'REFRESH_TOKEN_ROTATED') {
          await sleep(300);
          return requestRefresh();
        }
        throw error;
      }
    })()
      .then((session) => {
        setAccessToken(session.accessToken);
        return session;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

/* ------------------------------------------------------------------ */
/* Interceptores                                                       */
/* ------------------------------------------------------------------ */

http.interceptors.request.use((config) => {
  startRequest(config);
  if (accessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

function toApiError(error) {
  if (error instanceof ApiError) return error;

  if (error.response) {
    const { status, data } = error.response;
    const apiError = data?.error ?? {};
    return new ApiError({
      status,
      code: apiError.code ?? 'HTTP_ERROR',
      message: apiError.message ?? 'Ocurrió un error al procesar la solicitud',
      details: apiError.details,
      debug: apiError.debug,
    });
  }

  if (error.code === 'ECONNABORTED') {
    return new ApiError({ code: 'TIMEOUT', message: 'El servidor tardó demasiado en responder' });
  }

  return new ApiError({ message: 'No se pudo conectar con el servidor de NexCore' });
}

const SESSION_ENDED_CODES = new Set([
  'UNAUTHORIZED',
  'TOKEN_INVALID',
  'TOKEN_REVOKED',
  'ACCOUNT_DISABLED',
  'COMPANY_SUSPENDED',
]);

http.interceptors.response.use(
  (response) => {
    endRequest(response.config);
    return response;
  },
  async (error) => {
    endRequest(error.config);
    // Descargas (responseType blob): el error JSON llega como archivo; se lee para mostrar su mensaje.
    const body = error.response?.data;
    if (typeof Blob !== 'undefined' && body instanceof Blob && body.type.includes('json')) {
      try {
        error.response.data = JSON.parse(await body.text());
      } catch {
        /* se deja el mensaje genérico */
      }
    }
    const apiError = toApiError(error);
    const original = error.config;

    if (!original || original.skipAuthRefresh) return Promise.reject(apiError);

    // Token vencido: renovar una vez y reintentar.
    if (apiError.code === 'TOKEN_EXPIRED' && !original.retriedAfterRefresh) {
      try {
        await refreshSession();
      } catch (refreshError) {
        onSessionExpired(refreshError);
        return Promise.reject(refreshError);
      }
      original.retriedAfterRefresh = true;
      original.headers.Authorization = `Bearer ${accessToken}`;
      return http(original);
    }

    // La sesión ya no es válida (desactivado, contraseña cambiada en otro equipo...).
    if (apiError.status === 401 || SESSION_ENDED_CODES.has(apiError.code)) {
      if (accessToken) onSessionExpired(apiError);
    }

    return Promise.reject(apiError);
  }
);
