import { ArchiveRestore, ArrowLeft, FileUp, FolderKanban, Package, Pencil, PackageX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getProduct, updateProduct } from '../../../api/products.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDate, formatDateOnly } from '../../../utils/format';
import { ManifestHistoryCard } from '../components/ManifestHistoryCard';
import { ManifestUploadModal } from '../components/ManifestUploadModal';
import { PlanMatrix } from '../components/PlanMatrix';
import { PricesCard } from '../components/PricesCard';
import { ProductInstallationsCard } from '../components/ProductInstallationsCard';
import { ProductFormModal } from '../components/ProductFormModal';
import { useProductLookups } from '../hooks/useProductLookups';
import { MANIFEST_SOURCES, PRODUCT_STATUSES } from '../product-labels';
import { AuditHistoryCard } from '../../settings/components/audit/AuditHistoryCard';

const BackLink = () => (
  <Link to="/products" className="prd-detail__back">
    <ArrowLeft aria-hidden="true" /> Productos
  </Link>
);

/**
 * Ficha del producto: datos y estado, planes del manifiesto vigente
 * (funcionalidades y límites), precios de cada plan e historial de manifiestos.
 */
export function ProductDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const canManage = can('products.manage');
  const lookups = useProductLookups(canManage);

  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ product: null, error: null });
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [statusAction, setStatusAction] = useState(null);

  useEffect(() => {
    let active = true;
    getProduct(id)
      .then((product) => active && setState({ product, error: null }))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, version]);

  const refresh = () => setVersion((v) => v + 1);
  const { product, error } = state;

  if (error && !product) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Alert tone="danger" title="No se pudo abrir el producto">
          {error}
        </Alert>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="prd-detail">
        <BackLink />
        <Skeleton height="140px" />
        <div className="prd-detail__columns">
          <Skeleton height="320px" />
          <Skeleton height="320px" />
        </div>
      </div>
    );
  }

  const status = PRODUCT_STATUSES[product.status];
  const manifest = product.currentManifest;

  const changeStatus = async () => {
    const next = product.status === 'active' ? 'retired' : 'active';
    try {
      await updateProduct(product.id, { status: next });
      toast.success(next === 'retired' ? `${product.name} quedó retirado.` : `${product.name} está activo de nuevo.`);
      setStatusAction(null);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err), { title: 'No se pudo cambiar el estado' });
    }
  };

  return (
    <div className="prd-detail">
      <BackLink />

      <Card className={`prd-hero prd-hero--${product.status}`}>
        <div className="prd-hero__top">
          <div className="prd-hero__heading">
            <div className="prd-hero__eyebrow">
              <span className="prd-code">{product.code}</span>
              <Badge tone={status.tone} dot>
                {status.label}
              </Badge>
              {manifest ? <Badge>Versión {manifest.productVersion}</Badge> : <Badge tone="warning">Sin manifiesto</Badge>}
            </div>
            <h3 className="prd-hero__title">{product.name}</h3>
            {product.description && <p className="prd-hero__description">{product.description}</p>}
            {product.project && (
              <div className="prd-hero__meta">
                {can('projects.read') ? (
                  <Link to={`/projects/${product.project.id}`}>
                    <FolderKanban aria-hidden="true" />
                    {product.project.code} {product.project.name}
                  </Link>
                ) : (
                  <span>
                    <FolderKanban aria-hidden="true" />
                    {product.project.code} {product.project.name}
                  </span>
                )}
              </div>
            )}
          </div>
          {canManage && (
            <div className="prd-hero__actions">
              <Button icon={FileUp} onClick={() => setUploading(true)}>
                Subir manifiesto
              </Button>
              <Button variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
                Editar
              </Button>
              {product.status === 'active' ? (
                <Button variant="ghost" icon={PackageX} onClick={() => setStatusAction('retire')}>
                  Retirar
                </Button>
              ) : (
                <Button variant="ghost" icon={ArchiveRestore} onClick={() => setStatusAction('reactivate')}>
                  Reactivar
                </Button>
              )}
            </div>
          )}
        </div>
        {product.status === 'retired' && (
          <p className="prd-muted">Retirado el {formatDateOnly(product.retiredOn)}: no admite precios, instalaciones ni licencias nuevas. Lo existente se conserva.</p>
        )}
      </Card>

      <div className="prd-detail__columns">
        <div className="prd-detail__stack">
          <Card
            title="Planes"
            subtitle={
              manifest
                ? `Según el manifiesto ${manifest.productVersion} (${MANIFEST_SOURCES[manifest.source].toLowerCase()}, ${formatDate(manifest.receivedAt)}).`
                : 'Los define el manifiesto del producto.'
            }
          >
            {product.manifest ? (
              <>
                <PlanMatrix plans={product.plans} features={product.manifest.features} limits={product.manifest.limits} />
                <p className="prd-muted">
                  {manifest.trialDays > 0 ? `Prueba gratis de ${manifest.trialDays} días.` : 'Sin días de prueba.'}
                  {product.manifest.usageMetrics.length > 0 && (
                    <>
                      {' '}
                      Métricas de uso que reporta: <span className="prd-code">{product.manifest.usageMetrics.join(', ')}</span>
                    </>
                  )}
                </p>
              </>
            ) : (
              <EmptyState
                icon={Package}
                title="Aún no hay manifiesto"
                description={canManage ? 'Sube el nexcore.manifest.json del producto para ver sus planes y ponerles precio.' : 'Cuando se reciba el manifiesto del producto, sus planes aparecerán aquí.'}
                action={
                  canManage ? (
                    <Button icon={FileUp} onClick={() => setUploading(true)}>
                      Subir manifiesto
                    </Button>
                  ) : undefined
                }
              />
            )}
          </Card>
          <PricesCard product={product} canManage={canManage} lookups={lookups} onChanged={refresh} />
        </div>
        <div className="prd-detail__stack">
          <ProductInstallationsCard product={product} />
          <ManifestHistoryCard product={product} version={version} />
          <AuditHistoryCard entityType="product" entityId={product.id} />
        </div>
      </div>

      {canManage && (
        <>
          <ProductFormModal
            state={editing ? { mode: 'edit', product } : null}
            lookups={lookups}
            onClose={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              refresh();
            }}
          />
          <ManifestUploadModal
            open={uploading}
            product={product}
            onClose={() => setUploading(false)}
            onUploaded={() => {
              setUploading(false);
              refresh();
            }}
          />
          <ConfirmDialog
            open={statusAction === 'retire'}
            title={`¿Retirar ${product.name}?`}
            message="Deja de venderse: no admite precios, instalaciones ni licencias nuevas. Sus instalaciones y licencias actuales siguen funcionando y nada se borra. Puedes reactivarlo después."
            confirmLabel="Retirar"
            tone="danger"
            onConfirm={changeStatus}
            onClose={() => setStatusAction(null)}
          />
          <ConfirmDialog
            open={statusAction === 'reactivate'}
            title={`¿Reactivar ${product.name}?`}
            message="Vuelve a admitir precios, instalaciones y licencias nuevas."
            confirmLabel="Reactivar"
            onConfirm={changeStatus}
            onClose={() => setStatusAction(null)}
          />
        </>
      )}
    </div>
  );
}
