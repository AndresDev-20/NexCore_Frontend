import { ArrowRight, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listInstallations } from '../../../api/installations.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { CONNECTION_STATES, INSTALLATION_ENVIRONMENTS } from '../product-labels';

const LIMIT = 5;

/** Instalaciones activas del producto en su ficha (las 5 primeras) y enlace a la lista filtrada. */
export function ProductInstallationsCard({ product }) {
  const [state, setState] = useState({ id: null, rows: [], total: 0 });

  useEffect(() => {
    let active = true;
    listInstallations({ productId: product.id, limit: LIMIT })
      .then(({ rows, meta }) => active && setState({ id: product.id, rows, total: meta?.total ?? rows.length }))
      .catch(() => active && setState({ id: product.id, rows: [], total: 0 }));
    return () => {
      active = false;
    };
  }, [product.id]);

  const loading = state.id !== product.id;

  return (
    <Card
      title="Instalaciones"
      subtitle={loading ? undefined : state.total === 1 ? '1 activa' : `${state.total} activas`}
      actions={
        <Link className="prd-link" to={`/products/installations?productId=${product.id}`}>
          Ver todas <ArrowRight aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <Skeleton height="80px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={Server} title="Sin instalaciones activas" description="Cada despliegue del producto se registra como una instalación para darle sus credenciales." />
      ) : (
        <ul className="prd-hooks">
          {state.rows.map((i) => (
            <li key={i.id} className="prd-hooks__item">
              <Link to={`/products/installations/${i.id}`} className="prd-cell prd-link-row">
                <span className="prd-cell__main">{i.name}</span>
                <span className="prd-cell__meta">
                  {INSTALLATION_ENVIRONMENTS[i.environment].label}
                  {i.connection.reportedVersion ? ` · versión ${i.connection.reportedVersion}` : ''}
                </span>
              </Link>
              <Badge tone={CONNECTION_STATES[i.connection.state].tone} dot>
                {CONNECTION_STATES[i.connection.state].label}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
