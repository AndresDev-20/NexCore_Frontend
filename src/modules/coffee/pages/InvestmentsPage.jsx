import { Coins, Plus, Search, Wallet } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { addDecimal } from '../../../utils/decimal';
import { formatMoney } from '../../../utils/format';
import { CoffeeBreakdown } from '../components/CoffeeBreakdown';
import { InvestmentFormModal } from '../components/InvestmentFormModal';
import { InvestmentsTable } from '../components/InvestmentsTable';
import { ACTIVITY_OPTIONS, ACTIVITY_TYPES, FUNDING_OPTIONS, FUNDING_SOURCES } from '../coffee-labels';

/**
 * Inversiones de NexCoffe (Fase 34): todo lo que se le ha echado al café,
 * con filtros (lote, labor, origen, fechas) y los totales del filtro.
 */
export function InvestmentsPage() {
  const { can } = useAuth();
  const { lookups, celebrate } = useOutletContext();
  const canInvest = can('coffee.invest');
  const [searchParams, setSearchParams] = useSearchParams();

  const filter = (name) => searchParams.get(name) ?? '';
  const setFilter = (name) => (value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true }
    );

  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search.trim());
  const [refreshKey, setRefreshKey] = useState(0);
  const [totals, setTotals] = useState(null);
  const [formState, setFormState] = useState(null);
  const onLoaded = useCallback((meta) => setTotals(meta?.totals ?? null), []);

  const params = {
    lotId: filter('lotId'),
    activityType: filter('activityType'),
    fundingSource: filter('fundingSource'),
    dateFrom: filter('dateFrom'),
    dateTo: filter('dateTo'),
    search: debounced,
  };
  const currency = lookups?.baseCurrency ?? 'COP';
  const active = ['lotId', 'activityType', 'fundingSource', 'dateFrom', 'dateTo'].filter((n) => filter(n)).length;

  return (
    <>
      <div className="coffee-toolbar coffee-toolbar--end">
        {canInvest && (
          <Button icon={Plus} onClick={() => setFormState({ lotId: filter('lotId') && filter('lotId') !== 'farm' ? filter('lotId') : undefined, activityType: filter('activityType') || undefined })} disabled={!lookups}>
            Registrar gasto o inversión
          </Button>
        )}
      </div>

      <section className="finance-kpis" aria-label="Totales del filtro">
        <div className="finance-kpis__grid finance-kpis__grid--two">
          <KpiCard label={active || debounced ? 'Invertido con este filtro' : 'Invertido en total'} icon={Coins} tone="success" loading={!totals} value={totals && formatMoney(totals.amountBase, currency)}
            hint={totals ? `${totals.count} inversión${totals.count === 1 ? '' : 'es'} vigente${totals.count === 1 ? '' : 's'} · sin las anuladas` : undefined} />
          <KpiCard label="Puso Nexoon" icon={Wallet} tone="primary" loading={!totals}
            value={totals && formatMoney(totals.byFunding.filter((f) => f.fundingSource === 'account' || f.fundingSource === 'historic').reduce((acc, f) => addDecimal(acc, f.amountBase), '0.00'), currency)}
            hint="Desde cuentas de NexCore y lo de antes de NexCore" />
        </div>
      </section>

      {totals && totals.byActivity.length > 1 && (
        <Card title="Por labor" subtitle={`En ${currency}`}>
          <CoffeeBreakdown
            currency={currency}
            total={totals.amountBase}
            onSelect={setFilter('activityType')}
            items={totals.byActivity.map((r) => ({ key: r.activityType, label: ACTIVITY_TYPES[r.activityType].label, icon: ACTIVITY_TYPES[r.activityType].icon, color: ACTIVITY_TYPES[r.activityType].color, amount: r.amountBase, detail: `${r.count} registro${r.count === 1 ? '' : 's'}` }))}
          />
        </Card>
      )}

      <InvestmentsTable params={params} title="Gastos e inversiones" refreshKey={refreshKey} lookups={lookups} onLoaded={onLoaded} onChanged={() => setRefreshKey((k) => k + 1)}>
        <FilterBar className="finance-filters coffee-filters" activeCount={active}>
          <Input icon={Search} placeholder="Buscar por descripción, producto o código" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar inversiones" />
          <Select
            aria-label="Filtrar por lote"
            value={filter('lotId')}
            onChange={(e) => setFilter('lotId')(e.target.value)}
            options={[{ value: '', label: 'Todos los lotes' }, { value: 'farm', label: 'Toda la finca (sin lote)' }, ...(lookups?.lots ?? []).map((l) => ({ value: l.id, label: l.name }))]}
          />
          <Select aria-label="Filtrar por labor" value={filter('activityType')} onChange={(e) => setFilter('activityType')(e.target.value)} options={[{ value: '', label: 'Toda labor' }, ...ACTIVITY_OPTIONS]} />
          <Select aria-label="Filtrar por origen" value={filter('fundingSource')} onChange={(e) => setFilter('fundingSource')(e.target.value)} options={[{ value: '', label: 'Todo origen' }, ...FUNDING_OPTIONS]} />
          <Input type="date" aria-label="Desde" value={filter('dateFrom')} onChange={(e) => setFilter('dateFrom')(e.target.value)} />
          <Input type="date" aria-label="Hasta" value={filter('dateTo')} onChange={(e) => setFilter('dateTo')(e.target.value)} />
        </FilterBar>
        {filter('fundingSource') && <p className="finance-note">{FUNDING_SOURCES[filter('fundingSource')]?.hint}</p>}
      </InvestmentsTable>

      <InvestmentFormModal
        state={formState}
        lookups={lookups}
        onClose={() => setFormState(null)}
        onSaved={() => {
          setFormState(null);
          celebrate();
          setRefreshKey((k) => k + 1);
        }}
      />
    </>
  );
}
