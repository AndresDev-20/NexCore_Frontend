import { FileCode2, History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getProductManifest, listProductManifests } from '../../../api/products.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { MANIFEST_SOURCES, PLAN_LABELS } from '../product-labels';
import { PlanMatrix } from './PlanMatrix';

const PAGE_SIZE = 5;

/**
 * Historial de manifiestos del producto (más reciente primero). Cada uno se
 * abre con sus planes resueltos y el JSON guardado. `version` cambia al subir
 * uno nuevo para recargar.
 */
export function ManifestHistoryCard({ product, version }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [state, setState] = useState({ key: null, rows: [], total: 0, error: null });
  const [openId, setOpenId] = useState(null);
  const key = `${product.id}|${version}|${limit}`;

  useEffect(() => {
    let active = true;
    listProductManifests(product.id, { limit })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length, error: null }))
      .catch((error) => active && setState({ key, rows: [], total: 0, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [product.id, limit, key]);

  const loading = state.key !== key && state.rows.length === 0;

  return (
    <Card title="Manifiestos" subtitle="Cada versión distinta que se ha recibido. El vigente define los planes que se venden.">
      {state.error ? (
        <Alert tone="danger">{state.error}</Alert>
      ) : loading ? (
        <Skeleton height="120px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={History} title="Sin manifiestos" description="Súbelo a mano o se recibe cuando una instalación del producto arranca." />
      ) : (
        <>
          <ul className="prd-history">
            {state.rows.map((m) => (
              <li key={m.id}>
                <button type="button" className="prd-history__item" onClick={() => setOpenId(m.id)}>
                  <FileCode2 aria-hidden="true" className="prd-history__icon" />
                  <span className="prd-cell">
                    <span className="prd-cell__main">
                      Versión <span className="tabular-nums">{m.productVersion}</span>
                    </span>
                    <span className="prd-cell__meta">
                      {MANIFEST_SOURCES[m.source]}
                      {m.uploadedBy ? ` por ${m.uploadedBy.fullName}` : ''} · {formatDateTime(m.receivedAt)}
                    </span>
                    <span className="prd-cell__meta">{m.planCodes.map((c) => PLAN_LABELS[c]).join(' · ')}</span>
                  </span>
                  {m.isCurrent && <Badge tone="success">Vigente</Badge>}
                </button>
              </li>
            ))}
          </ul>
          {state.total > state.rows.length && (
            <Button variant="ghost" size="sm" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
              Ver {Math.min(PAGE_SIZE, state.total - state.rows.length)} más
            </Button>
          )}
        </>
      )}
      <ManifestDetailModal product={product} manifestId={openId} onClose={() => setOpenId(null)} />
    </Card>
  );
}

function ManifestDetailModal({ product, manifestId, onClose }) {
  const [state, setState] = useState({ id: null, manifest: null, error: null });

  useEffect(() => {
    if (!manifestId) return undefined;
    let active = true;
    getProductManifest(product.id, manifestId)
      .then((manifest) => active && setState({ id: manifestId, manifest, error: null }))
      .catch((error) => active && setState({ id: manifestId, manifest: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [product.id, manifestId]);

  // Listo solo cuando hay un manifiesto elegido y su respuesta ya llegó.
  const ready = Boolean(manifestId) && state.id === manifestId;
  const m = ready ? state.manifest : null;

  return (
    <Modal open={Boolean(manifestId)} onClose={onClose} size="xl" title={m ? `Manifiesto ${m.productVersion}` : 'Manifiesto'} description={m ? `${MANIFEST_SOURCES[m.source]} · ${formatDateTime(m.receivedAt)}` : undefined}>
      {!manifestId ? null : !ready ? (
        <Skeleton height="200px" radius="10px" />
      ) : state.error ? (
        <Alert tone="danger">{state.error}</Alert>
      ) : (
        <div className="prd-form">
          <div className="prd-cell__badges">
            {m.isCurrent && <Badge tone="success">Vigente</Badge>}
            <Badge>{m.trialDays} días de prueba</Badge>
            <span className="prd-code" title="Huella SHA-256 del contenido">
              SHA-256 {m.hash.slice(0, 16)}…
            </span>
          </div>
          <PlanMatrix plans={m.plans} features={m.content.features} limits={m.content.limits} />
          {m.content.usageMetrics.length > 0 && (
            <p className="prd-muted">
              Métricas de uso que reporta: <span className="prd-code">{m.content.usageMetrics.join(', ')}</span>
            </p>
          )}
          <details className="prd-json">
            <summary>Ver el JSON guardado</summary>
            <pre>{JSON.stringify(m.content, null, 2)}</pre>
          </details>
        </div>
      )}
    </Modal>
  );
}
