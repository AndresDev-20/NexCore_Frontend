import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Server } from 'lucide-react';
import { getHealth } from '../../../api/health.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import './ApiStatus.css';

const STATUS_VIEW = {
  ok: { tone: 'success', label: 'En línea' },
  degraded: { tone: 'warning', label: 'Degradado' },
  offline: { tone: 'danger', label: 'Sin conexión' },
};

/** Estado real de la API y de MySQL, leído de GET /api/v1/health. */
export function ApiStatus() {
  const [state, setState] = useState({ loading: true, data: null, error: null });

  const load = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const data = await getHealth();
      setState({ loading: false, data, error: null });
    } catch (error) {
      setState({ loading: false, data: null, error });
    }
  }, []);

  useEffect(() => {
    // Carga inicial: la petición es asíncrona, el estado se actualiza al resolver.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const { loading, data, error } = state;
  const statusKey = error ? 'offline' : data?.status ?? 'offline';
  const view = STATUS_VIEW[statusKey] ?? STATUS_VIEW.offline;
  const database = data?.dependencies?.database;

  return (
    <section className="api-status" aria-live="polite">
      <header className="api-status__header">
        <div>
          <h3 className="api-status__title">Estado del backend</h3>
          <p className="api-status__subtitle">
            Lectura en vivo de <code>GET /api/v1/health</code>
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          loading={loading}
          onClick={load}
        >
          Verificar
        </Button>
      </header>

      <div className="api-status__rows">
        <div className="api-status__row">
          <span className="api-status__label">
            <Server className="api-status__icon" aria-hidden="true" /> API NexCore
          </span>
          {loading && !data && !error ? (
            <Skeleton width="92px" height="24px" radius="999px" />
          ) : (
            <Badge tone={view.tone} dot pulse={statusKey === 'ok'}>
              {view.label}
            </Badge>
          )}
        </div>

        <div className="api-status__row">
          <span className="api-status__label">
            <Database className="api-status__icon" aria-hidden="true" /> MySQL
          </span>
          {loading && !data && !error ? (
            <Skeleton width="120px" height="24px" radius="999px" />
          ) : database?.status === 'up' ? (
            <Badge tone="success" dot>
              Conectado · <span className="tabular-nums">{database.latencyMs} ms</span>
            </Badge>
          ) : (
            <Badge tone="danger" dot>
              {error ? 'Sin datos' : 'Caído'}
            </Badge>
          )}
        </div>
      </div>

      {error && <p className="api-status__error">{error.message}</p>}
      {data && (
        <p className="api-status__meta">
          Entorno <strong>{data.environment}</strong> · activo hace{' '}
          <span className="tabular-nums">{data.uptimeSeconds}</span> s
        </p>
      )}
    </section>
  );
}
