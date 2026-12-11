import { Package, PackagePlus, Percent, Plus, Receipt, Store, Trash2, Warehouse } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { deleteDryBatch, getCoffeeStock, listCoffeeSales, listDryBatches, voidCoffeeSale } from '../../../api/coffee.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import { KpiCard } from '../../../components/KpiCard/KpiCard';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { VoidReasonModal } from '../../finance/components/VoidReasonModal';
import { DryBatchFormModal } from '../components/DryBatchFormModal';
import { SaleFormModal } from '../components/SaleFormModal';
import { SALE_DESTINATIONS, SALE_UNITS, arrobasText, kilosText } from '../coffee-labels';

const PAGE_SIZE = 15;

/**
 * Ventas y bodega de NexCoffe (Fase 35): el café pergamino seco que hay en
 * bodega (en kilos, arrobas y cargas), sus entradas y las ventas.
 */
export function SalesPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups, celebrate } = useOutletContext();
  const canSell = can('coffee.sell');
  const today = todayIn(me.company?.timezone);
  const currency = lookups?.baseCurrency ?? 'COP';
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState(1);
  const [stock, setStock] = useState(null);
  const [batches, setBatches] = useState({ key: null, rows: [] });
  const [sales, setSales] = useState({ key: null, rows: [], meta: null });
  const [adding, setAdding] = useState(false);
  const [selling, setSelling] = useState(false);
  const [voiding, setVoiding] = useState(null);

  const key = `${refresh}`;
  const salesKey = `${refresh}|${page}`;
  useEffect(() => {
    let active = true;
    getCoffeeStock()
      .then((data) => active && setStock(data))
      .catch(() => {});
    listDryBatches()
      .then((rows) => active && setBatches({ key, rows }))
      .catch((error) => {
        if (!active) return;
        setBatches({ key, rows: [] });
        toast.error(errorMessage(error), { title: 'No se pudo cargar la bodega' });
      });
    return () => {
      active = false;
    };
  }, [key, toast]);

  useEffect(() => {
    let active = true;
    listCoffeeSales({ page, limit: PAGE_SIZE })
      .then(({ rows, meta }) => active && setSales({ key: salesKey, rows, meta }))
      .catch((error) => {
        if (!active) return;
        setSales({ key: salesKey, rows: [], meta: null });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar las ventas' });
      });
    return () => {
      active = false;
    };
  }, [salesKey, page, toast]);

  const changed = () => setRefresh((n) => n + 1);
  const totals = sales.meta?.totals;

  const removeBatch = async (batch) => {
    try {
      await deleteDryBatch(batch.id);
      toast.success(`Se quitó la entrada ${batch.code}.`);
      changed();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo quitar la entrada' });
    }
  };

  const saleColumns = [
    { key: 'date', header: 'Fecha', render: (r) => <span className="tabular-nums">{formatDateOnly(r.saleDate)}</span> },
    {
      key: 'buyer',
      header: 'Venta',
      mobile: 'title',
      render: (r) => (
        <span className="finance-cell">
          <span className="finance-cell__main">{r.buyer}</span>
          <span className="finance-cell__meta">
            <span className="finance-code">{r.code}</span> {Number(r.quantity).toLocaleString('es-CO')} {SALE_UNITS[r.quantityUnit].short} · {formatMoney(r.unitPrice, r.currencyCode)} por {SALE_UNITS[r.priceUnit].short}
          </span>
        </span>
      ),
    },
    { key: 'kilos', header: 'Café', align: 'right', mobile: 'hide', render: (r) => <span className="tabular-nums">{arrobasText(r.arrobas)}</span> },
    { key: 'destination', header: 'Entró a', render: (r) => <Badge tone={SALE_DESTINATIONS[r.destination].tone}>{r.account?.name ?? SALE_DESTINATIONS[r.destination].short}</Badge> },
    {
      key: 'amount',
      header: 'Neto',
      align: 'right',
      render: (r) => (
        <span className="finance-cell finance-cell--right">
          <span className={`tabular-nums${r.status === 'void' ? ' coffee-recent__amount--void' : ''}`}>{formatMoney(r.amount, r.currencyCode)}</span>
          {r.deductions !== '0.00' && <span className="finance-cell__meta">− {formatMoney(r.deductions, r.currencyCode)} descuentos</span>}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) =>
        r.status === 'void' ? (
          <Badge tone="neutral">Anulada</Badge>
        ) : canSell ? (
          <Button variant="ghost" size="sm" onClick={() => setVoiding(r)}>
            Anular
          </Button>
        ) : null,
    },
  ];

  const batchColumns = [
    { key: 'date', header: 'Fecha', render: (r) => <span className="tabular-nums">{formatDateOnly(r.producedOn)}</span> },
    {
      key: 'kilos',
      header: 'Café seco',
      mobile: 'title',
      render: (r) => (
        <span className="finance-cell">
          <span className="finance-cell__main tabular-nums">
            {kilosText(r.kilos)} · {arrobasText(r.arrobas)}
          </span>
          <span className="finance-cell__meta">
            <span className="finance-code">{r.code}</span> {r.lot?.name ?? 'Toda la finca'}
            {r.cherryPerDryKilo ? ` · ${String(Number(r.cherryPerDryKilo)).replace('.', ',')} kg de cereza por kilo seco` : ''}
          </span>
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) =>
        canSell ? <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Quitar la entrada ${r.code}`} onClick={() => removeBatch(r)} /> : null,
    },
  ];

  return (
    <>
      <div className="coffee-toolbar coffee-toolbar--end">
        {canSell && (
          <>
            <Button variant="secondary" icon={PackagePlus} onClick={() => setAdding(true)}>
              Entrada a bodega
            </Button>
            <Button icon={Plus} onClick={() => setSelling(true)} disabled={!stock || stock.kilos === '0.000' || !lookups}>
              Registrar venta
            </Button>
          </>
        )}
      </div>

      <section className="finance-kpis" aria-label="Bodega y ventas">
        <div className="finance-kpis__grid finance-kpis__grid--four">
          <KpiCard label="En bodega" icon={Warehouse} tone="success" loading={!stock} value={stock && arrobasText(stock.arrobas)} hint={stock ? `${kilosText(stock.kilos)} · ${String(Number(stock.cargas)).replace('.', ',')} cargas` : undefined} />
          <KpiCard label="Vendido" icon={Store} tone="primary" loading={!totals} value={totals && formatMoney(totals.amountBase, currency)} hint={totals ? `${arrobasText(totals.arrobas)} en ${totals.count} venta${totals.count === 1 ? '' : 's'}` : undefined} />
          <KpiCard label="Descuentos" icon={Receipt} tone="warning" loading={!totals} value={totals && formatMoney(totals.deductions, currency)} hint="Lo que el comprador descontó por calidad o humedad" />
          <KpiCard label="Rendimiento" icon={Percent} tone="neutral" loading={!stock} value={stock && (stock.cherryPerDryKilo ? `${String(Number(stock.cherryPerDryKilo)).replace('.', ',')} : 1` : '—')} hint="Kilos de cereza por kilo seco" />
        </div>
      </section>

      <Card flush title="Ventas" subtitle="Café pergamino seco por kilo, arroba o carga">
        <DataTable
          caption="Ventas de café"
          columns={saleColumns}
          rows={sales.key === salesKey ? sales.rows : []}
          loading={sales.key !== salesKey}
          skeletonRows={4}
          pagination={sales.key === salesKey ? sales.meta : null}
          onPageChange={setPage}
          empty={{ icon: Store, title: 'Todavía no hay ventas', description: 'Cuando vendas café aparece aquí con lo que entró y a dónde.' }}
        />
      </Card>

      <Card flush title="Entradas a bodega" subtitle="El café seco que sale del beneficio y secado">
        <DataTable
          caption="Entradas de café seco"
          columns={batchColumns}
          rows={batches.key === key ? batches.rows : []}
          loading={batches.key !== key}
          skeletonRows={3}
          empty={{ icon: Package, title: 'La bodega está vacía', description: 'Anota los kilos de café seco que salen del secado para poder venderlos.' }}
        />
      </Card>

      <DryBatchFormModal open={adding} lookups={lookups} today={today} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); changed(); }} />
      <SaleFormModal
        open={selling}
        stock={stock}
        lookups={lookups}
        today={today}
        onClose={() => setSelling(false)}
        onSaved={() => {
          setSelling(false);
          celebrate();
          changed();
        }}
      />
      <VoidReasonModal
        open={Boolean(voiding)}
        title={`¿Anular la venta ${voiding?.code ?? ''}?`}
        consequence={
          voiding?.account
            ? 'No se borra: queda anulada, el café vuelve a la bodega y la plata sale de la cuenta con la fecha de hoy.'
            : 'No se borra: queda anulada y el café vuelve a la bodega.'
        }
        confirmLabel="Anular venta"
        onConfirm={async (reason) => {
          await voidCoffeeSale(voiding.id, reason);
          toast.success(`${voiding.code} quedó anulada: el café volvió a la bodega.`);
          setVoiding(null);
          changed();
        }}
        onClose={() => setVoiding(null)}
      />
    </>
  );
}
