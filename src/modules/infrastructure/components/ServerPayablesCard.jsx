import { ArrowRight, Receipt } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listDocuments } from '../../../api/finance.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { DOCUMENT_STATUSES } from '../../finance/finance-documents';

const LIMIT = 5;

/**
 * Últimas cuentas por pagar del servidor (solo con finance.read): sus facturas
 * reales, que se reparten entre sus proyectos con el reparto de su fecha.
 */
export function ServerPayablesCard({ serverId }) {
  const [state, setState] = useState({ serverId: null, rows: [], total: 0, error: false });

  useEffect(() => {
    let active = true;
    listDocuments('payable', { serverId, limit: LIMIT, sort: 'issueDate', order: 'desc' })
      .then(({ rows, meta }) => active && setState({ serverId, rows, total: meta?.total ?? rows.length, error: false }))
      .catch(() => active && setState({ serverId, rows: [], total: 0, error: true }));
    return () => {
      active = false;
    };
  }, [serverId]);

  const loading = state.serverId !== serverId;

  return (
    <Card title="Facturas del servidor" subtitle="Cuentas por pagar imputadas a este servidor: su costo real.">
      {loading ? (
        <Skeleton height="80px" />
      ) : state.error ? (
        <p className="infra-links__empty">No se pudieron cargar las facturas.</p>
      ) : state.rows.length === 0 ? (
        <p className="infra-links__empty">Aún no hay cuentas por pagar imputadas a este servidor. Regístralas en Finanzas › Por pagar eligiendo "Imputar a: Servidor".</p>
      ) : (
        <ul className="infra-links">
          {state.rows.map((doc) => {
            const status = DOCUMENT_STATUSES[doc.status];
            return (
              <li key={doc.id} className="infra-links__item">
                <Link className="infra-links__name" to={`/finance/payables/${doc.id}`}>
                  <Receipt aria-hidden="true" />
                  <span className="infra-cell">
                    <span>{doc.code ?? 'Borrador'} · {doc.concept}</span>
                    <span className="infra-cell__meta">{formatDateOnly(doc.issueDate)}</span>
                  </span>
                </Link>
                <span className="infra-cell infra-cell--end">
                  <span className="tabular-nums">{formatMoney(doc.subtotal, doc.currencyCode)}</span>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !state.error && state.total > 0 && (
        <Link className="infra-card-link" to={`/finance/payables?serverId=${serverId}`}>
          {state.total > LIMIT ? `Ver las ${state.total}` : 'Ver en Finanzas'} <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </Card>
  );
}
