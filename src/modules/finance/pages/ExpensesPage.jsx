import { Building2, Plus, Receipt, RefreshCw, Search, User, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFinanceSummary, listDocuments, listWithdrawals } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney, formatPercent } from '../../../utils/format';
import { DocumentFormModal } from '../components/DocumentFormModal';
import { PersonalExpenseModal } from '../components/PersonalExpenseModal';
import { WithdrawalDetailModal } from '../components/WithdrawalDetailModal';
import { DOCUMENT_STATUSES } from '../finance-documents';
import { WITHDRAWAL_STATUSES, categoryOptions, isNegative } from '../finance-labels';
import { PERIOD_PRESETS, periodRange } from '../finance-period';
import { useFinanceLookups } from '../hooks/useFinanceLookups';
import { ReportLinks } from '../../reports/components/ReportLinks';

const PAGE_SIZE = 15;
// En «Todos» se mezclan las dos listas en el navegador: hasta 100 de cada tipo.
const MERGE_LIMIT = 100;

const TYPE_VIEWS = [
  { value: '', label: 'Todos' },
  { value: 'personal', label: 'Personales' },
  { value: 'business', label: 'Del negocio' },
];

/** Fila común de la lista: un gasto personal (retiro) o uno del negocio (cuenta por pagar causada). */
const fromWithdrawal = (w) => ({
  key: `p-${w.id}`,
  source: 'personal',
  id: w.id,
  code: w.code,
  date: w.withdrawalDate,
  description: w.description,
  meta: [w.category?.name, w.account?.name].filter(Boolean).join(' · '),
  amount: w.amount,
  currencyCode: w.currencyCode,
  status: WITHDRAWAL_STATUSES[w.status],
  createdAt: w.createdAt,
});

const fromPayable = (d) => ({
  key: `b-${d.id}`,
  source: 'business',
  id: d.id,
  code: d.code,
  date: d.issueDate,
  description: d.concept,
  meta: [d.vendor?.name, d.category?.name].filter(Boolean).join(' · '),
  amount: d.total,
  currencyCode: d.currencyCode,
  status: DOCUMENT_STATUSES[d.status],
  createdAt: d.createdAt,
});

const byDateDesc = (a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt));

/**
 * Gastos (Fase 31): en una sola pantalla, los personales (retiros del dueño:
 * bajan el saldo, no la utilidad) y los del negocio (cuentas por pagar
 * causadas: sí bajan la utilidad). Los personales exigen finance.personal.
 */
export function ExpensesPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { lookups } = useFinanceLookups();
  const today = todayIn(me.company?.timezone);

  const canPersonal = can('finance.personal');
  const canBusiness = can(['finance.create']) && can('finance.approve');
  const canVoid = canPersonal;

  const [preset, setPreset] = useState('month');
  const [custom, setCustom] = useState(() => periodRange('month', today));
  const range = useMemo(() => (preset === 'custom' ? custom : periodRange(preset, today)), [preset, custom, today]);
  const invalidRange = !range.dateFrom || !range.dateTo || range.dateFrom > range.dateTo;

  const [type, setType] = useState(canPersonal ? '' : 'business');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  const [list, setList] = useState({ key: null, rows: [], meta: null, truncated: false });
  const [totals, setTotals] = useState({ key: null, personal: null, summary: null, error: null });
  const [chooser, setChooser] = useState(false);
  const [personalOpen, setPersonalOpen] = useState(false);
  const [businessOpen, setBusinessOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);

  const showPersonal = canPersonal && type !== 'business';
  const showBusiness = type !== 'personal';
  const baseCurrency = lookups?.baseCurrency ?? me.company?.baseCurrency ?? 'COP';

  // Categorías del filtro según el tipo (las personales solo con permiso).
  const categories = useMemo(() => {
    const personal = showPersonal ? (lookups?.personalCategories ?? []).map((c) => ({ ...c, group: 'Personal' })) : [];
    const business = showBusiness ? (lookups?.expenseCategories ?? []) : [];
    if (personal.length && business.length) {
      return [
        ...categoryOptions(personal).map((o) => ({ ...o, label: `Personal · ${o.label}` })),
        ...categoryOptions(business).map((o) => ({ ...o, label: `Negocio · ${o.label}` })),
      ];
    }
    return categoryOptions(personal.length ? personal : business);
  }, [lookups, showPersonal, showBusiness]);

  const personalCategoryIds = useMemo(() => new Set((lookups?.personalCategories ?? []).map((c) => c.id)), [lookups]);

  // Totales del período: gastos del negocio y saldo real (resumen) y los personales (meta.totals).
  const totalsKey = `${range.dateFrom}|${range.dateTo}|${refreshKey}`;
  useEffect(() => {
    if (invalidRange) return undefined;
    let active = true;
    Promise.all([
      getFinanceSummary(range),
      canPersonal ? listWithdrawals({ dateFrom: range.dateFrom, dateTo: range.dateTo, limit: 1 }) : Promise.resolve(null),
    ])
      .then(([summary, personal]) => active && setTotals({ key: totalsKey, summary, personal: personal?.meta.totals ?? null, error: null }))
      .catch((error) => active && setTotals({ key: totalsKey, summary: null, personal: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [range, invalidRange, totalsKey, canPersonal]);

  // Lista: un solo tipo pagina en el servidor; «Todos» mezcla los dos en el navegador.
  const listKey = `${totalsKey}|${type}|${categoryId}|${accountId}|${debouncedSearch}|${page}`;
  useEffect(() => {
    if (invalidRange) return undefined;
    let active = true;
    const merged = showPersonal && showBusiness;
    const paging = merged ? { page: 1, limit: MERGE_LIMIT } : { page, limit: PAGE_SIZE };
    const personalCategory = categoryId && personalCategoryIds.has(categoryId);
    const wantsPersonal = showPersonal && (!categoryId || personalCategory);
    const wantsBusiness = showBusiness && (!categoryId || !personalCategory) && !accountId;

    Promise.all([
      wantsPersonal
        ? listWithdrawals({
            ...paging,
            dateFrom: range.dateFrom,
            dateTo: range.dateTo,
            ...(categoryId ? { categoryId } : {}),
            ...(accountId ? { accountId } : {}),
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
          })
        : null,
      wantsBusiness
        ? listDocuments('payable', {
            ...paging,
            status: 'incurred',
            sort: 'issueDate',
            order: 'desc',
            issueFrom: range.dateFrom,
            issueTo: range.dateTo,
            ...(categoryId ? { categoryId } : {}),
            ...(debouncedSearch ? { search: debouncedSearch } : {}),
          })
        : null,
    ])
      .then(([personal, business]) => {
        if (!active) return;
        const rows = [...(personal?.rows ?? []).map(fromWithdrawal), ...(business?.rows ?? []).map(fromPayable)].sort(byDateDesc);
        if (!merged) {
          setList({ key: listKey, rows, meta: (personal ?? business)?.meta ?? null, truncated: false });
          return;
        }
        const total = rows.length;
        const pages = Math.ceil(total / PAGE_SIZE);
        const truncated = (personal?.meta.total ?? 0) > MERGE_LIMIT || (business?.meta.total ?? 0) > MERGE_LIMIT;
        setList({
          key: listKey,
          rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
          meta: { page, limit: PAGE_SIZE, total, totalPages: pages, hasNextPage: page < pages, hasPrevPage: page > 1 },
          truncated,
        });
      })
      .catch((error) => {
        if (!active) return;
        setList({ key: listKey, rows: [], meta: null, truncated: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los gastos' });
      });
    return () => {
      active = false;
    };
  }, [listKey, range, invalidRange, showPersonal, showBusiness, categoryId, accountId, debouncedSearch, page, personalCategoryIds, toast]);

  const resetPage = (setter) => (value) => {
    setPage(1);
    setter(value);
  };
  const refresh = () => setRefreshKey((k) => k + 1);

  const totalsLoading = !invalidRange && totals.key !== totalsKey;
  const listLoading = !invalidRange && list.key !== listKey;
  const money = (value) => formatMoney(value, baseCurrency);
  const summary = totalsLoading ? null : totals.summary;
  const personal = totalsLoading ? null : totals.personal;
  const realBalance = summary?.accounts?.totalsByCurrency?.find((t) => t.currencyCode === baseCurrency);
  const otherBalances = (summary?.accounts?.totalsByCurrency ?? []).filter((t) => t.currencyCode !== baseCurrency);

  const openNew = () => {
    if (canPersonal && canBusiness) setChooser(true);
    else if (canPersonal) setPersonalOpen(true);
    else setBusinessOpen(true);
  };
  const choose = (kind) => {
    setChooser(false);
    if (kind === 'personal') setPersonalOpen(true);
    else setBusinessOpen(true);
  };

  const columns = [
    { key: 'date', header: 'Fecha', render: (r) => <span className="tabular-nums">{formatDateOnly(r.date)}</span> },
    {
      key: 'expense',
      header: 'Gasto',
      render: (r) => (
        <span className="finance-movement">
          <span className={`finance-movement__icon expense-type expense-type--${r.source}`} aria-hidden="true">
            {r.source === 'personal' ? <User /> : <Building2 />}
          </span>
          <span className="finance-cell">
            <span className="finance-cell__main finance-cell__clamp">{r.description}</span>
            <span className="finance-cell__meta">
              {r.code && <span className="finance-code">{r.code}</span>} {r.meta}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      render: (r) => (r.source === 'personal' ? <Badge tone="primary">Personal</Badge> : <Badge tone="neutral">Del negocio</Badge>),
    },
    {
      key: 'amount',
      header: 'Monto',
      align: 'right',
      render: (r) => <span className="tabular-nums finance-amount--out">{formatMoney(r.amount, r.currencyCode)}</span>,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (r) => (
        <Badge tone={r.status.tone} dot>
          {r.status.label}
        </Badge>
      ),
    },
  ];

  const filtersActive = Boolean(categoryId || accountId || debouncedSearch);

  return (
    <>
      <div className="finance-toolbar">
        <div className="finance-toolbar__period">
          <Segmented label="Período" options={PERIOD_PRESETS} value={preset} onChange={resetPage(setPreset)} />
        </div>
        {(canPersonal || canBusiness) && (
          <div className="finance-toolbar__actions">
            <Button icon={Plus} onClick={openNew} disabled={!lookups}>
              Registrar gasto
            </Button>
          </div>
        )}
      </div>
      {preset === 'custom' ? (
        <div className="finance-toolbar__dates">
          <Input type="date" label="Desde" value={custom.dateFrom} max={today} onChange={(e) => resetPage(setCustom)((c) => ({ ...c, dateFrom: e.target.value }))} />
          <Input type="date" label="Hasta" value={custom.dateTo} max={today} onChange={(e) => resetPage(setCustom)((c) => ({ ...c, dateTo: e.target.value }))} />
        </div>
      ) : (
        <p className="finance-toolbar__range">
          {formatDateOnly(range.dateFrom)} — {formatDateOnly(range.dateTo)}
        </p>
      )}

      {/* Fase 31 (31.3): los reportes de estos gastos (cada enlace solo aparece con su permiso). */}
      {!invalidRange && (
        <ReportLinks
          links={[
            { key: 'personal-expenses', label: 'Gastos personales', params: { ...range, groupBy: 'category' } },
            { key: 'expenses', label: 'Gastos del negocio', params: range },
            { key: 'cashflow', label: 'Flujo de caja (con retiros)', params: range },
          ]}
        />
      )}

      {invalidRange ? (
        <Alert tone="warning" title="Elige un período válido">
          Indica las dos fechas, con la inicial antes de la final.
        </Alert>
      ) : totals.error && !totalsLoading ? (
        <Alert tone="danger" title="No se pudieron cargar los totales">
          {totals.error}{' '}
          <Button variant="ghost" size="sm" icon={RefreshCw} onClick={refresh}>
            Reintentar
          </Button>
        </Alert>
      ) : (
        <section className="finance-kpis" aria-label="Totales del período">
          <div className={`finance-kpis__grid${canPersonal ? '' : ' finance-kpis__grid--two'}`}>
            <KpiCard
              label="Gastos del negocio"
              icon={Building2}
              tone="warning"
              loading={totalsLoading}
              value={summary && money(summary.incurred.subtotal)}
              hint={summary ? `${summary.incurred.documents} causado${summary.incurred.documents === 1 ? '' : 's'} · sin IVA · bajan la utilidad` : 'Bajan la utilidad'}
            />
            {canPersonal && (
              <KpiCard
                label="Gastos personales"
                icon={User}
                tone="primary"
                loading={totalsLoading}
                value={personal && money(personal.amountBase)}
                hint={personal ? `${personal.count} retiro${personal.count === 1 ? '' : 's'} · no bajan la utilidad` : 'No bajan la utilidad'}
              />
            )}
            <KpiCard
              label="Saldo real"
              icon={Wallet}
              tone={realBalance && isNegative(realBalance.balance) ? 'danger' : 'success'}
              loading={totalsLoading}
              value={summary && (realBalance ? money(realBalance.balance) : money('0'))}
              hint={
                otherBalances.length
                  ? `Más ${otherBalances.map((t) => formatMoney(t.balance, t.currencyCode)).join(' · ')}`
                  : `En tus cuentas al ${formatDateOnly(range.dateTo)}`
              }
            />
          </div>
        </section>
      )}

      {showPersonal && personal && personal.byCategory.length > 0 && (
        <Card title="Gastos personales por categoría" subtitle={`En ${baseCurrency}, sin los anulados`}>
          <ul className="expense-breakdown">
            {personal.byCategory.map((c) => {
              const share = Number(personal.amountBase) > 0 ? Number(c.amountBase) / Number(personal.amountBase) : 0;
              return (
                <li key={c.categoryId ?? 'none'} className="expense-breakdown__item">
                  <button type="button" className="expense-breakdown__button" onClick={() => resetPage(setCategoryId)(c.categoryId ?? '')} aria-label={`Ver solo ${c.name}`}>
                    <span className="expense-breakdown__name">{c.name ?? 'Sin categoría'}</span>
                    <span className="expense-breakdown__value tabular-nums">
                      {money(c.amountBase)} <small>{formatPercent(share * 100, 0)}</small>
                    </span>
                    <span className="expense-breakdown__bar" aria-hidden="true">
                      <span style={{ width: `${Math.max(share * 100, 1)}%` }} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card flush>
        <FilterBar className="finance-filters expense-filters" activeCount={[type, categoryId, accountId].filter(Boolean).length}>
          <Input icon={Search} placeholder="Buscar por descripción o código" value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} aria-label="Buscar gastos" />
          {canPersonal && <Segmented label="Tipo de gasto" options={TYPE_VIEWS} value={type} onChange={(v) => { setPage(1); setType(v); setCategoryId(''); setAccountId(''); }} />}
          <Select aria-label="Filtrar por categoría" value={categoryId} onChange={(e) => resetPage(setCategoryId)(e.target.value)} options={[{ value: '', label: 'Toda categoría' }, ...categories]} />
          {showPersonal && (
            <Select
              aria-label="Filtrar por cuenta"
              value={accountId}
              onChange={(e) => resetPage(setAccountId)(e.target.value)}
              options={[{ value: '', label: 'Toda cuenta' }, ...(lookups?.accounts ?? []).map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }))]}
            />
          )}
        </FilterBar>
        {accountId && showBusiness && (
          <p className="finance-note">Con una cuenta elegida solo se ven los gastos personales: los del negocio se pagan en Pagos.</p>
        )}
        {list.truncated && <p className="finance-note">Se muestran los 100 más recientes de cada tipo. Elige un tipo para ver todos.</p>}
        <DataTable
          caption="Gastos del período"
          columns={columns}
          rows={listLoading ? [] : list.rows}
          rowKey="key"
          loading={listLoading}
          skeletonRows={6}
          pagination={listLoading ? null : list.meta}
          onPageChange={setPage}
          onRowClick={(r) => (r.source === 'personal' ? setDetailId(r.id) : navigate(`/finance/payables/${r.id}`))}
          empty={{
            icon: Receipt,
            title: filtersActive ? 'No hay gastos con esos filtros' : 'No hay gastos en este período',
            description: !filtersActive && (canPersonal || canBusiness) ? 'Registra lo que sale de tus cuentas: lo personal y lo del negocio.' : undefined,
          }}
        />
      </Card>

      <Modal open={chooser} onClose={() => setChooser(false)} title="¿Qué tipo de gasto es?" size="sm">
        <div className="expense-chooser">
          <button type="button" className="expense-chooser__option" onClick={() => choose('personal')} data-autofocus>
            <span className="expense-type expense-type--personal" aria-hidden="true"><User /></span>
            <span>
              <strong>Personal</strong>
              <span>Para ti: la moto, el transporte, la comida. Baja el saldo de la cuenta, no la utilidad de Nexoon.</span>
            </span>
          </button>
          <button type="button" className="expense-chooser__option" onClick={() => choose('business')}>
            <span className="expense-type expense-type--business" aria-hidden="true"><Building2 /></span>
            <span>
              <strong>Del negocio</strong>
              <span>Lo que Nexoon necesita para operar: VPS, dominios, herramientas. Baja el saldo y la utilidad.</span>
            </span>
          </button>
        </div>
      </Modal>

      <PersonalExpenseModal
        open={personalOpen}
        lookups={lookups}
        onClose={() => setPersonalOpen(false)}
        onSaved={() => {
          setPersonalOpen(false);
          refresh();
        }}
      />

      <DocumentFormModal
        kind="payable"
        state={businessOpen ? { mode: 'paid' } : null}
        lookups={lookups}
        onClose={() => setBusinessOpen(false)}
        onSaved={() => {
          setBusinessOpen(false);
          refresh();
        }}
      />

      <WithdrawalDetailModal withdrawalId={detailId} baseCurrency={baseCurrency} canVoid={canVoid} onClose={() => setDetailId(null)} onChanged={refresh} />
    </>
  );
}
