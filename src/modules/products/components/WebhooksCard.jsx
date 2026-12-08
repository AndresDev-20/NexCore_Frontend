import { BellRing, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listInstallationWebhooks, retryInstallationWebhook } from '../../../api/installations.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { WEBHOOK_STATUSES } from '../product-labels';

const PAGE_SIZE = 8;

/**
 * Avisos (webhooks) que NexCore envió a la instalación cuando cambió una
 * licencia. Con products.manage se reintenta uno fallido.
 */
export function WebhooksCard({ installation, canManage, version }) {
  const toast = useToast();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(null);
  const [state, setState] = useState({ key: null, rows: [], total: 0, error: null });
  const key = `${installation.id}|${version}|${limit}|${reload}`;

  useEffect(() => {
    let active = true;
    listInstallationWebhooks(installation.id, { limit })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length, error: null }))
      .catch((error) => active && setState({ key, rows: [], total: 0, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [installation.id, limit, key]);

  const retry = async (delivery) => {
    setBusy(delivery.id);
    try {
      await retryInstallationWebhook(installation.id, delivery.id);
      toast.success('Aviso en cola: se enviará en menos de un minuto.');
      setReload((r) => r + 1);
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo reintentar' });
    } finally {
      setBusy(null);
    }
  };

  const loading = state.key !== key && state.rows.length === 0;

  return (
    <Card title="Avisos al producto" subtitle="Cada cambio de una licencia se avisa al producto; si no responde, se reintenta a 1, 5 y 15 minutos.">
      {state.error ? (
        <Alert tone="danger">{state.error}</Alert>
      ) : loading ? (
        <Skeleton height="100px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={BellRing} title="Sin avisos todavía" description="Aparecerán cuando cambie la licencia de alguno de sus clientes." />
      ) : (
        <>
          <ul className="prd-hooks">
            {state.rows.map((d) => {
              const status = WEBHOOK_STATUSES[d.status];
              return (
                <li key={d.id} className="prd-hooks__item">
                  <span className="prd-cell">
                    <span className="prd-cell__main">
                      {d.event} · <span className="prd-code">{d.tenantRef}</span>
                    </span>
                    <span className="prd-cell__meta">
                      {formatDateTime(d.createdAt)} · {d.attempts === 1 ? '1 intento' : `${d.attempts} intentos`}
                      {d.lastStatusCode ? ` · respondió ${d.lastStatusCode}` : ''}
                    </span>
                    {/* El código ya va en «respondió …»: el error solo se muestra si dice algo más (sin respuesta, conexión rechazada…). */}
                    {d.status !== 'delivered' && d.lastError && !d.lastError.startsWith('Respondió') && <span className="prd-cell__meta prd-hooks__error">{d.lastError}</span>}
                    {d.status === 'pending' && d.nextAttemptAt && <span className="prd-cell__meta">Próximo intento: {formatDateTime(d.nextAttemptAt)}</span>}
                  </span>
                  <span className="prd-prices__side">
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                    {canManage && d.status === 'failed' && installation.status === 'active' && (
                      <Button variant="ghost" size="sm" icon={RotateCcw} loading={busy === d.id} onClick={() => retry(d)}>
                        Reintentar
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          {state.total > state.rows.length && (
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
              Ver más
            </Button>
          )}
        </>
      )}
    </Card>
  );
}
