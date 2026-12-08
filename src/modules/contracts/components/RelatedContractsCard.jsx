import { ArrowRight, FileSignature } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listContracts } from '../../../api/contracts.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatDateOnly } from '../../../utils/format';
import { CONTRACT_STATUSES, contractType, daysText, daysTone } from '../contract-labels';
import '../Contracts.css';

/**
 * Contratos vigentes (borrador, activo o suspendido) de un cliente o de un
 * proyecto, para sus fichas (contracts.read). filter: { clientId } | { projectId }
 */
export function RelatedContractsCard({ filter, refreshKey }) {
  const [field, value] = Object.entries(filter)[0];
  const key = `${field}|${value}|${refreshKey}`;
  const [state, setState] = useState({ key: null, rows: [], total: 0, error: false });

  useEffect(() => {
    let active = true;
    listContracts({ [field]: value, limit: 5, sort: 'endDate', order: 'asc' })
      .then(({ rows, meta }) => active && setState({ key, rows, total: meta?.total ?? rows.length, error: false }))
      .catch(() => active && setState({ key, rows: [], total: 0, error: true }));
    return () => {
      active = false;
    };
  }, [field, value, key]);

  const loading = state.key !== key;

  return (
    <Card title="Contratos" subtitle="Vigentes: borradores, activos y suspendidos.">
      {loading ? (
        <Skeleton height="80px" />
      ) : state.error ? (
        <p className="ctr-empty">No se pudieron cargar los contratos.</p>
      ) : state.rows.length === 0 ? (
        <p className="ctr-empty">Sin contratos vigentes.</p>
      ) : (
        <ul className="ctr-list ctr-list--compact">
          {state.rows.map((c) => {
            const status = CONTRACT_STATUSES[c.status];
            return (
              <li key={c.id} className="ctr-list__item">
                <span className="ctr-list__icon" aria-hidden="true">
                  <FileSignature />
                </span>
                <span className="ctr-list__main">
                  <Link to={`/contracts/${c.id}`} className="ctr-list__name">
                    {c.code} · {c.title}
                  </Link>
                  <span className="ctr-cell__meta">
                    {contractType(c.type).label} · {c.startDate ? formatDateOnly(c.startDate) : 'sin inicio'} – {c.endDate ? formatDateOnly(c.endDate) : 'indefinido'}
                  </span>
                </span>
                <span className="ctr-list__side">
                  <Badge tone={status.tone} dot>
                    {status.label}
                  </Badge>
                  {c.daysToEnd !== null && c.daysToEnd <= 45 && (
                    <Badge tone={daysTone(c.daysToEnd)}>{c.daysToEnd < 0 ? `Venció ${daysText(c.daysToEnd).toLowerCase()}` : `Termina ${daysText(c.daysToEnd).toLowerCase()}`}</Badge>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !state.error && (
        <Link className="ctr-card-link" to={`/contracts?${field}=${value}`}>
          {state.total > state.rows.length ? `Ver los ${state.total} contratos` : 'Ver en Contratos'} <ArrowRight aria-hidden="true" />
        </Link>
      )}
    </Card>
  );
}
