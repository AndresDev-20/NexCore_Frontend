import { Coins } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listInvestments } from '../../../api/coffee.api';
import { Badge } from '../../../components/Badge/Badge';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { ACTIVITY_TYPES, FUNDING_SOURCES, INVESTMENT_STATUSES, quantityText } from '../coffee-labels';
import { InvestmentDetailModal } from './InvestmentDetailModal';
import { InvestmentFormModal } from './InvestmentFormModal';

const PAGE_SIZE = 15;

/**
 * Tabla de inversiones de NexCoffe (Fase 34) con su detalle, corrección y
 * anulación. `params`: filtros del listado (lotId, activityType, fundingSource,
 * dateFrom, dateTo, search). `onLoaded(meta)` recibe los totales del filtro.
 */
export function InvestmentsTable({ lotId, params = {}, title, refreshKey = 0, lookups, onChanged, onLoaded, hideLot = false, children }) {
  const { can } = useAuth();
  const toast = useToast();
  const canInvest = can('coffee.invest');
  const [page, setPage] = useState(1);
  const [ownRefresh, setOwnRefresh] = useState(0);
  const [state, setState] = useState({ key: null, rows: [], meta: null });
  const [detailId, setDetailId] = useState(null);
  const [detailVersion, setDetailVersion] = useState(0);
  const [editing, setEditing] = useState(null);

  const paramsKey = JSON.stringify({ lotId, ...params });
  // Al cambiar los filtros se vuelve a la página 1.
  const [lastParams, setLastParams] = useState(paramsKey);
  if (lastParams !== paramsKey) {
    setLastParams(paramsKey);
    setPage(1);
  }

  const key = `${paramsKey}|${page}|${refreshKey}|${ownRefresh}`;
  useEffect(() => {
    let active = true;
    const query = Object.fromEntries(Object.entries({ ...JSON.parse(paramsKey), page, limit: PAGE_SIZE }).filter(([, v]) => v !== '' && v !== undefined && v !== null));
    listInvestments(query)
      .then(({ rows, meta }) => {
        if (!active) return;
        setState({ key, rows, meta });
        onLoaded?.(meta);
      })
      .catch((error) => {
        if (!active) return;
        setState({ key, rows: [], meta: null });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las inversiones' });
      });
    return () => {
      active = false;
    };
    // onLoaded puede cambiar de identidad en cada render del padre; el efecto depende de la consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, paramsKey, page, toast]);

  const loading = state.key !== key;
  const changed = () => {
    setOwnRefresh((n) => n + 1);
    setDetailVersion((n) => n + 1);
    onChanged?.();
  };

  const columns = [
    { key: 'date', header: 'Fecha', render: (r) => <span className="tabular-nums">{formatDateOnly(r.investmentDate)}</span> },
    {
      key: 'labor',
      header: 'Labor',
      mobile: 'title',
      render: (r) => {
        const activity = ACTIVITY_TYPES[r.activityType];
        const detail = [quantityText(r), !hideLot && (r.lot?.name ?? 'Toda la finca')].filter(Boolean).join(' · ');
        return (
          <span className="finance-movement">
            <span className="coffee-activity-icon" style={{ '--tone': activity.color }} aria-hidden="true">
              <activity.icon />
            </span>
            <span className="finance-cell">
              <span className="finance-cell__main finance-cell__clamp">{r.description}</span>
              <span className="finance-cell__meta">
                <span className="finance-code">{r.code}</span> {activity.label}
                {detail ? ` · ${detail}` : ''}
              </span>
            </span>
          </span>
        );
      },
    },
    {
      key: 'source',
      header: 'Salió de',
      render: (r) => (
        <Badge tone={FUNDING_SOURCES[r.fundingSource].tone}>
          {r.account ? r.account.name : FUNDING_SOURCES[r.fundingSource].short}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (r) => <span className={`tabular-nums${r.status === 'void' ? ' coffee-recent__amount--void' : ''}`}>{formatMoney(r.amount, r.currencyCode)}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      mobile: 'hide',
      render: (r) => (
        <Badge tone={INVESTMENT_STATUSES[r.status].tone} dot>
          {INVESTMENT_STATUSES[r.status].label}
        </Badge>
      ),
    },
  ];

  return (
    <Card flush title={title}>
      {children}
      <DataTable
        caption={title ?? 'Inversiones'}
        columns={columns}
        rows={loading ? [] : state.rows}
        rowKey="id"
        loading={loading}
        skeletonRows={5}
        pagination={loading ? null : state.meta}
        onPageChange={setPage}
        onRowClick={(r) => setDetailId(r.id)}
        empty={{ icon: Coins, title: 'No hay inversiones', description: 'Cada abono, limpia o fumigación que registres aparece aquí.' }}
      />
      <InvestmentDetailModal
        investmentId={detailId}
        version={detailVersion}
        baseCurrency={lookups?.baseCurrency ?? 'COP'}
        canInvest={canInvest}
        onEdit={(inv) => setEditing({ investment: inv })}
        onClose={() => setDetailId(null)}
        onChanged={changed}
      />
      <InvestmentFormModal
        state={editing}
        lookups={lookups}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          changed();
        }}
      />
    </Card>
  );
}
