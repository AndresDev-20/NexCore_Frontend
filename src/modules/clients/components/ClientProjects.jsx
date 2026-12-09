import { FolderKanban, Gift } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listProjectSales } from '../../../api/project-sales.api';
import { listProjects } from '../../../api/projects.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { formatMoney } from '../../../utils/format';
import { ProjectStatus } from '../../projects/components/ProjectBits';
import { SaleDetailModal } from '../../projects/components/SaleDetailModal';
import { SALE_STATUSES } from '../../projects/project-labels';
import '../../projects/components/SellProject.css';

/**
 * Proyectos que compró el cliente (Fase 32). Con projects.financial se ven sus
 * compras (precio, lo pagado y lo que debe, y el detalle de cada venta); sin
 * él, solo los proyectos (si el usuario no ve todos, solo en los que participa).
 */
export function ClientProjects({ client, refreshKey }) {
  const { can } = useAuth();
  const withPrices = can('projects.financial');
  const [state, setState] = useState({ key: null, rows: [] });
  const [saleId, setSaleId] = useState(null);
  const [localKey, setLocalKey] = useState(0);
  const key = `${client.id}|${refreshKey}|${localKey}`;

  useEffect(() => {
    let active = true;
    const request = withPrices
      ? listProjectSales({ clientId: client.id, limit: 50 })
      : listProjects({ clientId: client.id, limit: 50, archived: 'all' });
    request
      .then(({ rows }) => active && setState({ key, rows }))
      .catch(() => active && setState({ key, rows: [] }));
    return () => {
      active = false;
    };
  }, [client.id, withPrices, key]);

  const loading = state.key !== key;
  const count = state.rows.length;

  return (
    <Card title="Proyectos comprados" subtitle={loading ? undefined : `${count} ${withPrices ? (count === 1 ? 'compra' : 'compras') : count === 1 ? 'proyecto' : 'proyectos'}`}>
      {loading ? (
        <Skeleton height="48px" radius="10px" />
      ) : count === 0 ? (
        <EmptyState icon={FolderKanban} title="Aún no ha comprado proyectos" description="Véndele un proyecto desde su ficha en Proyectos (botón «Vender proyecto»)." />
      ) : withPrices ? (
        <ul className="sale-list">
          {state.rows.map((sale, index) => (
            <li key={sale.id} style={{ '--i': index }}>
              <button type="button" className={`sale-item sale-item--${sale.status}`} onClick={() => setSaleId(sale.id)}>
                <span className="sale-item__top">
                  <span className="sale-item__client">{sale.project?.name}</span>
                  <Badge tone={SALE_STATUSES[sale.status].tone} dot>
                    {SALE_STATUSES[sale.status].label}
                  </Badge>
                </span>
                <span className="sale-item__price">
                  {sale.isGift ? (
                    <span className="sale-item__gift">
                      <Gift aria-hidden="true" /> Regalo
                    </span>
                  ) : (
                    <strong className="tabular-nums">{formatMoney(sale.agreedPrice, sale.currencyCode)}</strong>
                  )}
                  <span className="sale-item__code">{sale.code}</span>
                </span>
                {!sale.isGift && (
                  <span className="sale-item__meta tabular-nums">
                    Pagado {formatMoney(sale.payments.paid, sale.currencyCode)} · Debe {formatMoney(sale.payments.balance, sale.currencyCode)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="client-projects">
          {state.rows.map((project, index) => (
            <li key={project.id} style={{ '--i': index }}>
              <Link to={`/projects/${project.id}`} className={`client-projects__item${project.isArchived ? ' client-projects__item--archived' : ''}`}>
                <span className="client-projects__code">{project.code}</span>
                <span className="client-projects__name">{project.name}</span>
                <ProjectStatus status={project.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <SaleDetailModal saleId={saleId} onClose={() => setSaleId(null)} onChanged={() => setLocalKey((k) => k + 1)} />
    </Card>
  );
}
