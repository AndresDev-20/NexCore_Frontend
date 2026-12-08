import { FilterX, Pencil, Plus, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listExchangeRates } from '../../../../api/currencies.api';
import { Button } from '../../../../components/Button/Button';
import { Card } from '../../../../components/Card/Card';
import { DataTable } from '../../../../components/DataTable/DataTable';
import { Input } from '../../../../components/Form/Input';
import { Select } from '../../../../components/Form/Select';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { formatDateOnly, formatDateTime, formatRate } from '../../../../utils/format';

const PAGE_SIZE = 10;
const EMPTY_FILTERS = { currency: '', from: '', to: '' };

/** Historial paginado de tasas con filtros por moneda y fechas. */
export function RateHistory({ currencies, baseCurrency, refreshKey, canManage, onCreate, onEdit }) {
  const toast = useToast();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE };
    if (filters.currency) params.currency = filters.currency;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;

    listExchangeRates(params)
      .then(({ rows, meta }) => {
        if (active) setResult({ rows, meta, loading: false });
      })
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudo cargar el historial' });
      });
    return () => {
      active = false;
    };
  }, [filters, page, refreshKey, toast]);

  const changeFilter = (name) => (event) => {
    setResult((prev) => ({ ...prev, loading: true }));
    setPage(1);
    setFilters((prev) => ({ ...prev, [name]: event.target.value }));
  };

  const clearFilters = () => {
    setResult((prev) => ({ ...prev, loading: true }));
    setPage(1);
    setFilters(EMPTY_FILTERS);
  };

  const changePage = (next) => {
    setResult((prev) => ({ ...prev, loading: true }));
    setPage(next);
  };

  const hasFilters = Object.values(filters).some(Boolean);

  const columns = [
    { key: 'effectiveDate', header: 'Vigente desde', render: (row) => formatDateOnly(row.effectiveDate) },
    {
      key: 'currencyCode',
      header: 'Moneda',
      render: (row) => <span className="currency-list__code">{row.currencyCode}</span>,
    },
    {
      key: 'rate',
      header: `Tasa (${baseCurrency})`,
      align: 'right',
      render: (row) => formatRate(row.rate),
    },
    {
      key: 'notes',
      header: 'Nota',
      render: (row) => <span className="rate-notes" title={row.notes ?? ''}>{row.notes ?? '—'}</span>,
    },
    {
      key: 'createdBy',
      header: 'Registrada por',
      render: (row) => (
        <span title={`Registrada: ${formatDateTime(row.createdAt)}`}>
          {row.createdBy?.fullName ?? '—'}
          {row.updatedBy && <small className="rate-notes"> · corregida por {row.updatedBy.fullName}</small>}
        </span>
      ),
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          icon={Pencil}
          iconOnly
          aria-label={`Corregir tasa de ${row.currencyCode} del ${formatDateOnly(row.effectiveDate)}`}
          title="Corregir"
          onClick={() => onEdit(row)}
        />
      ),
    });
  }

  return (
    <Card
      title="Historial de tasas"
      subtitle="De la más reciente a la más antigua."
      flush
      actions={
        canManage && (
          <Button size="sm" icon={Plus} onClick={() => onCreate()}>
            Registrar tasa
          </Button>
        )
      }
    >
      <div className="rate-filters">
        <Select
          label="Moneda"
          value={filters.currency}
          onChange={changeFilter('currency')}
          options={[
            { value: '', label: 'Todas' },
            ...currencies.filter((c) => !c.isBase).map((c) => ({ value: c.code, label: c.code })),
          ]}
        />
        <Input label="Desde" type="date" value={filters.from} onChange={changeFilter('from')} />
        <Input label="Hasta" type="date" value={filters.to} onChange={changeFilter('to')} />
        <Button variant="ghost" icon={FilterX} onClick={clearFilters} disabled={!hasFilters}>
          Limpiar
        </Button>
      </div>

      <DataTable
        caption="Historial de tasas de cambio"
        columns={columns}
        rows={result.rows}
        loading={result.loading}
        skeletonRows={4}
        pagination={result.meta}
        onPageChange={changePage}
        empty={{
          icon: TrendingUp,
          title: hasFilters ? 'No hay tasas con esos filtros' : 'Aún no hay tasas registradas',
          description: hasFilters
            ? 'Cambia o limpia los filtros.'
            : 'Registra la primera tasa para poder usar otras monedas en cobros y pagos.',
        }}
      />
    </Card>
  );
}
