import { ArrowDownLeft, ArrowLeft, ArrowRightLeft, ArrowUpRight, Pencil, ScrollText } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getAccountMovements, getFinancialAccount } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { AccountFormModal } from '../components/AccountFormModal';
import { TransferModal } from '../components/TransferModal';
import { accountType, isNegative, movementLabel } from '../finance-labels';
import { PERIOD_PRESETS, periodRange } from '../finance-period';
import { useFinanceLookups } from '../hooks/useFinanceLookups';

/** Extracto de una cuenta: saldo inicial del período, cada movimiento con su saldo acumulado y saldo final. */
export function AccountDetailPage() {
  const { id } = useParams();
  const { user: me, can } = useAuth();
  const { lookups, reload: reloadLookups } = useFinanceLookups();
  const canManage = can('finance.approve');
  const today = todayIn(me.company?.timezone);

  const [preset, setPreset] = useState('month');
  const [custom, setCustom] = useState(() => periodRange('month', today));
  const range = useMemo(() => (preset === 'custom' ? custom : periodRange(preset, today)), [preset, custom, today]);
  const invalidRange = !range.dateFrom || !range.dateTo || range.dateFrom > range.dateTo;

  const [refreshKey, setRefreshKey] = useState(0);
  const requestKey = `${id}|${range.dateFrom}|${range.dateTo}|${refreshKey}`;
  const [state, setState] = useState({ key: null, ledger: null, error: null });
  const [account, setAccount] = useState(null);
  const [formState, setFormState] = useState(null);
  const [transferOpen, setTransferOpen] = useState(false);

  useEffect(() => {
    let active = true;
    getFinancialAccount(id)
      .then((data) => active && setAccount(data))
      .catch((error) => active && setState((s) => ({ ...s, error: errorMessage(error) })));
    return () => {
      active = false;
    };
  }, [id, refreshKey]);

  useEffect(() => {
    if (invalidRange) return undefined;
    let active = true;
    getAccountMovements(id, range)
      .then((ledger) => active && setState({ key: requestKey, ledger, error: null }))
      .catch((error) => active && setState({ key: requestKey, ledger: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [id, range, invalidRange, requestKey]);

  const loading = state.key !== requestKey;
  const { ledger } = state;
  const currency = account?.currencyCode ?? ledger?.account.currencyCode;
  const money = (value) => formatMoney(value, currency);
  const refresh = () => setRefreshKey((k) => k + 1);

  if (state.error && !account) {
    return (
      <div className="finance-detail">
        <Link to="/finance/accounts" className="finance-detail__back">
          <ArrowLeft aria-hidden="true" /> Cuentas
        </Link>
        <Alert tone="danger" title="No se pudo abrir la cuenta">
          {state.error}
        </Alert>
      </div>
    );
  }

  const { label: typeLabel, icon: TypeIcon } = accountType(account?.type);
  const startsLater = ledger && ledger.dateFrom !== range.dateFrom;

  const columns = [
    { key: 'date', header: 'Fecha', render: (m) => <span className="tabular-nums">{formatDateOnly(m.date)}</span> },
    {
      key: 'type',
      header: 'Movimiento',
      render: (m) => {
        const Icon = m.source === 'transfer' ? ArrowRightLeft : m.direction === 'incoming' ? ArrowDownLeft : ArrowUpRight;
        return (
          <span className="finance-movement">
            <span className={`finance-movement__icon finance-movement__icon--${m.amount.startsWith('-') ? 'out' : 'in'}`} aria-hidden="true">
              <Icon />
            </span>
            <span className="finance-cell">
              <span className="finance-cell__main">{movementLabel(m)}</span>
              <span className="finance-cell__meta">
                {[m.code, m.counterparty].filter(Boolean).join(' · ')}
              </span>
            </span>
          </span>
        );
      },
    },
    {
      key: 'reference',
      header: 'Referencia',
      render: (m) => (
        <span className="finance-cell__badges">
          {m.reference ?? <span className="finance-cell__none">—</span>}
          {m.status === 'void' && <Badge tone="danger">Anulado después</Badge>}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      render: (m) => (
        <span className={`finance-amount tabular-nums finance-amount--${m.amount.startsWith('-') ? 'out' : 'in'}`}>
          {m.amount.startsWith('-') ? money(m.amount) : `+${money(m.amount)}`}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Saldo',
      align: 'right',
      render: (m) => <span className={`tabular-nums${isNegative(m.balance) ? ' finance-amount--out' : ''}`}>{money(m.balance)}</span>,
    },
  ];

  return (
    <div className="finance-detail">
      <Link to="/finance/accounts" className="finance-detail__back">
        <ArrowLeft aria-hidden="true" /> Cuentas
      </Link>

      <Card className="finance-hero">
        {!account ? (
          <Skeleton height="64px" />
        ) : (
          <div className="finance-hero__top">
            <span className="finance-account__icon finance-hero__icon" aria-hidden="true">
              <TypeIcon />
            </span>
            <div className="finance-hero__heading">
              <h3 className="finance-hero__title">
                {account.name}
                {!account.isActive && <Badge>Desactivada</Badge>}
              </h3>
              <p className="finance-hero__meta">
                {typeLabel}
                {account.bankName ? ` · ${account.bankName}` : ''}
                {account.accountLast4 ? ` · ****${account.accountLast4}` : ''} · {account.currencyCode} · Saldo inicial de{' '}
                {money(account.openingBalance)} el {formatDateOnly(account.openingDate)}
              </p>
            </div>
            {canManage && (
              <div className="finance-hero__actions">
                {account.isActive && (
                  <Button variant="secondary" icon={ArrowRightLeft} onClick={() => setTransferOpen(true)} disabled={(lookups?.accounts.length ?? 0) < 2}>
                    Trasladar
                  </Button>
                )}
                <Button variant="ghost" icon={Pencil} onClick={() => setFormState({ mode: 'edit', account })}>
                  Editar
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented label="Período del extracto" options={PERIOD_PRESETS} value={preset} onChange={setPreset} />
        </div>
        {preset === 'custom' ? (
          <div className="finance-toolbar__dates">
            <Input type="date" label="Desde" value={custom.dateFrom} max={today} onChange={(e) => setCustom((c) => ({ ...c, dateFrom: e.target.value }))}
              error={invalidRange && custom.dateFrom && custom.dateTo ? 'La fecha inicial no puede ser posterior a la final' : null} />
            <Input type="date" label="Hasta" value={custom.dateTo} max={today} onChange={(e) => setCustom((c) => ({ ...c, dateTo: e.target.value }))} />
          </div>
        ) : (
          <p className="finance-toolbar__range">
            {formatDateOnly(range.dateFrom)} — {formatDateOnly(range.dateTo)}
          </p>
        )}
      </div>

      {invalidRange ? (
        <Alert tone="warning" title="Elige un período válido">Indica las dos fechas, con la inicial antes de la final.</Alert>
      ) : state.error && !loading ? (
        <Alert tone="danger" title="No se pudo cargar el extracto">{state.error}</Alert>
      ) : (
        <>
          <div className="finance-ledger-summary">
            {[
              ['Saldo al iniciar', ledger?.openingBalance, ''],
              ['Entradas', ledger?.inflows, 'in'],
              ['Salidas', ledger?.outflows && (ledger.outflows === '0.00' ? '0.00' : `-${ledger.outflows}`), 'out'],
              ['Saldo al cierre', ledger?.closingBalance, 'total'],
            ].map(([label, value, tone]) => (
              <div key={label} className={`finance-ledger-summary__item${tone ? ` finance-ledger-summary__item--${tone}` : ''}`}>
                <span className="finance-ledger-summary__label">{label}</span>
                {loading || !ledger ? (
                  <Skeleton width="70%" height="24px" />
                ) : (
                  <span className={`finance-ledger-summary__value tabular-nums${isNegative(value) && tone !== 'out' ? ' finance-amount--out' : ''}`}>{money(value)}</span>
                )}
              </div>
            ))}
          </div>
          {startsLater && !loading && (
            <p className="finance-note">El extracto empieza el {formatDateOnly(ledger.dateFrom)}, fecha del saldo inicial de la cuenta.</p>
          )}

          <Card flush>
            {!loading && ledger?.movements.length === 0 ? (
              <EmptyState icon={ScrollText} title="Sin movimientos en el período" description="Los recibos, egresos y traslados de esta cuenta aparecerán aquí." />
            ) : (
              <DataTable caption="Movimientos de la cuenta" columns={columns} rows={loading ? [] : ledger?.movements ?? []} loading={loading} skeletonRows={5} />
            )}
          </Card>
        </>
      )}

      <AccountFormModal
        state={formState}
        currencies={lookups?.currencies ?? []}
        baseCurrency={lookups?.baseCurrency}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          reloadLookups();
          refresh();
        }}
      />
      <TransferModal
        open={transferOpen}
        accounts={lookups?.accounts ?? []}
        fromAccountId={id}
        onClose={() => setTransferOpen(false)}
        onSaved={() => {
          setTransferOpen(false);
          refresh();
        }}
      />
    </div>
  );
}
