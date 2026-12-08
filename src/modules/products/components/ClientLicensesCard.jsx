import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listLicenses } from '../../../api/licenses.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatDateOnly } from '../../../utils/format';
import { LICENSE_STATUSES, PLAN_LABELS, priceText } from '../product-labels';
import '../Products.css';

const LIMIT = 5;

/** Qué paga (o hasta cuándo prueba) una licencia, en una línea. */
function billingText(license) {
  if (license.effectiveStatus !== license.status) {
    return license.status === 'trial' ? `La prueba terminó el ${formatDateOnly(license.trialEndsOn)}` : `La gracia terminó el ${formatDateOnly(license.graceUntil)}`;
  }
  if (license.isTrial) return `Prueba hasta el ${formatDateOnly(license.trialEndsOn)}`;
  if (license.status === 'past_due' && license.graceUntil) return `${priceText(license.price)} · gracia hasta el ${formatDateOnly(license.graceUntil)}`;
  return priceText(license.price) ?? 'Sin precio';
}

/**
 * Licencias vigentes (no canceladas) de un cliente en su ficha (licenses.read)
 * y enlace a la lista filtrada por el cliente.
 */
export function ClientLicensesCard({ clientId, clientName, refreshKey }) {
  const key = `${clientId}|${refreshKey}`;
  const [state, setState] = useState({ key: null, rows: [], total: 0, error: false });

  useEffect(() => {
    let active = true;
    listLicenses({ clientId, limit: LIMIT })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length, error: false }))
      .catch(() => active && setState({ key, rows: [], total: 0, error: true }));
    return () => {
      active = false;
    };
  }, [clientId, key]);

  const loading = state.key !== key;

  return (
    <Card
      title="Licencias"
      subtitle="Sus planes en los productos de Nexoon."
      actions={
        <Link className="prd-link" to={`/products/licenses?clientId=${clientId}`} state={{ clientName }}>
          {state.total > state.rows.length ? `Ver las ${state.total}` : 'Ver todas'} <ArrowRight aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <Skeleton height="80px" radius="10px" />
      ) : state.error ? (
        <p className="prd-muted">No se pudieron cargar las licencias.</p>
      ) : state.rows.length === 0 ? (
        <p className="prd-muted">Sin licencias vigentes.</p>
      ) : (
        <ul className="prd-hooks">
          {state.rows.map((l) => (
            <li key={l.id} className="prd-hooks__item">
              <Link to={`/products/licenses/${l.id}`} className="prd-cell prd-link-row">
                <span className="prd-cell__main">
                  {l.product?.name} · Plan {PLAN_LABELS[l.planCode]}
                </span>
                <span className="prd-cell__meta">
                  {l.installation?.tenancy === 'multi' ? `${l.tenant?.tenantRef} · ` : ''}
                  {billingText(l)}
                </span>
              </Link>
              <Badge tone={LICENSE_STATUSES[l.effectiveStatus].tone} dot>
                {LICENSE_STATUSES[l.effectiveStatus].label}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
