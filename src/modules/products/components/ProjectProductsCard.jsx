import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listLicenses } from '../../../api/licenses.api';
import { listProducts } from '../../../api/products.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { PRODUCT_STATUSES } from '../product-labels';
import '../Products.css';

const licensesText = (total) => (total === 1 ? '1 licencia vigente' : `${total} licencias vigentes`);

/**
 * Productos que nacieron de un proyecto (products.read), en la ficha del
 * proyecto: versión vigente, estado y, con licenses.read, sus licencias vigentes.
 * No se muestra si el proyecto no tiene productos.
 */
export function ProjectProductsCard({ projectId, canReadLicenses }) {
  const [state, setState] = useState({ id: null, rows: [] });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { rows } = await listProducts({ projectId, includeRetired: true, limit: 10 });
        const totals = canReadLicenses
          ? await Promise.all(rows.map((p) => listLicenses({ productId: p.id, limit: 1 }).then(({ meta }) => meta?.total ?? 0).catch(() => null)))
          : rows.map(() => null);
        if (active) setState({ id: projectId, rows: rows.map((p, i) => ({ ...p, licenses: totals[i] })) });
      } catch {
        if (active) setState({ id: projectId, rows: [] });
      }
    })();
    return () => {
      active = false;
    };
  }, [projectId, canReadLicenses]);

  if (state.id !== projectId) {
    return (
      <Card title="Producto">
        <Skeleton height="48px" radius="10px" />
      </Card>
    );
  }
  if (state.rows.length === 0) return null;

  return (
    <Card title={state.rows.length === 1 ? 'Producto' : 'Productos'} subtitle="Lo que se vende y se licencia a partir de este proyecto.">
      <ul className="prd-hooks">
        {state.rows.map((p) => (
          <li key={p.id} className="prd-hooks__item">
            <span className="prd-cell">
              <Link to={`/products/${p.id}`} className="prd-cell__main prd-link-row">
                {p.name}
              </Link>
              <span className="prd-cell__meta">
                {p.currentManifest ? `Versión ${p.currentManifest.productVersion}` : 'Sin manifiesto'}
                {p.licenses !== null && (
                  <>
                    {' · '}
                    <Link to={`/products/licenses?productId=${p.id}`}>{licensesText(p.licenses)}</Link>
                  </>
                )}
              </span>
            </span>
            <Badge tone={PRODUCT_STATUSES[p.status].tone} dot>
              {PRODUCT_STATUSES[p.status].label}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
