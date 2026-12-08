import { Pencil, Plus, Power, PowerOff, Tags } from 'lucide-react';
import { useState } from 'react';
import { updateProductPrice } from '../../../api/products.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatMoney } from '../../../utils/format';
import { SERVICE_CYCLES } from '../../contracts/contract-labels';
import { PriceFormModal } from './PriceFormModal';

/**
 * Precios de los planes del producto, agrupados por plan, y los que quedaron
 * fuera del manifiesto vigente. Con products.manage: agregar, editar,
 * desactivar y reactivar (un producto retirado no admite precios nuevos).
 */
export function PricesCard({ product, canManage, lookups, onChanged }) {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(null);
  const plans = product.plans ?? [];
  const editable = canManage && product.status === 'active';

  const toggle = async (price) => {
    setBusy(price.id);
    try {
      await updateProductPrice(product.id, price.id, { isActive: !price.isActive });
      toast.success(price.isActive ? `Precio desactivado: ya no se ofrece en licencias nuevas.` : 'Precio reactivado.');
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el precio' });
    } finally {
      setBusy(null);
    }
  };

  const priceRow = (price) => {
    const cycle = SERVICE_CYCLES[price.billingCycle];
    return (
      <li key={price.id} className={`prd-prices__item${price.isActive ? '' : ' prd-prices__item--off'}`}>
        <div className="prd-prices__main">
          <span className="prd-prices__amount tabular-nums">
            {formatMoney(price.total, price.currencyCode)}
            <small>{cycle.short}</small>
          </span>
          <span className="prd-cell__meta">
            {cycle.label} · {price.currencyCode}
            {price.billingCycle !== 'monthly' && ` · ${formatMoney(price.monthlyAmount, price.currencyCode)}/mes sin IVA`}
            {price.taxAmount !== '0.00' && ` · IVA ${formatMoney(price.taxAmount, price.currencyCode)}`}
            {price.category && ` · ${price.category.name}`}
          </span>
          {price.notes && <span className="prd-cell__meta">{price.notes}</span>}
        </div>
        <div className="prd-prices__side">
          {!price.inManifest && <Badge tone="warning">{price.planName}</Badge>}
          {!price.isActive && <Badge>Inactivo</Badge>}
          {editable && (
            <>
              <Button variant="ghost" size="sm" iconOnly icon={Pencil} aria-label={`Editar precio ${cycle.label} ${price.currencyCode}`} onClick={() => setForm({ mode: 'edit', price })} />
              {(price.isActive || price.inManifest) && (
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  icon={price.isActive ? PowerOff : Power}
                  aria-label={price.isActive ? 'Desactivar precio' : 'Reactivar precio'}
                  title={price.isActive ? 'Desactivar' : 'Reactivar'}
                  loading={busy === price.id}
                  onClick={() => toggle(price)}
                />
              )}
            </>
          )}
        </div>
      </li>
    );
  };

  const hasPrices = plans.some((p) => p.prices.length) || product.orphanPrices.length > 0;

  return (
    <Card
      title="Precios"
      subtitle="Lo que paga el cliente por cada plan. Las funcionalidades y los límites los define el manifiesto."
      actions={
        editable && plans.length > 0 ? (
          <Button size="sm" icon={Plus} onClick={() => setForm({ mode: 'create' })}>
            Agregar precio
          </Button>
        ) : null
      }
    >
      {plans.length === 0 ? (
        <EmptyState icon={Tags} title="Sin planes todavía" description="Sube el manifiesto del producto: sus planes aparecerán aquí para ponerles precio." />
      ) : !hasPrices ? (
        <EmptyState icon={Tags} title="Sin precios" description={editable ? 'Agrega el precio de cada plan para poder activar licencias pagas.' : undefined} />
      ) : (
        <div className="prd-prices">
          {plans.map((plan) => (
            <section key={plan.code} className="prd-prices__plan">
              <header className="prd-prices__head">
                <h4>{plan.name}</h4>
                {editable && (
                  <Button variant="ghost" size="sm" icon={Plus} onClick={() => setForm({ mode: 'create', planCode: plan.code })}>
                    Precio
                  </Button>
                )}
              </header>
              {plan.prices.length ? <ul className="prd-prices__list">{plan.prices.map(priceRow)}</ul> : <p className="prd-muted">Sin precio.</p>}
            </section>
          ))}
          {product.orphanPrices.length > 0 && (
            <section className="prd-prices__plan prd-prices__plan--orphan">
              <header className="prd-prices__head">
                <h4>Fuera del manifiesto vigente</h4>
              </header>
              <p className="prd-muted">El manifiesto actual ya no declara estos planes: sus precios se conservan, pero no se pueden reactivar.</p>
              <ul className="prd-prices__list">{product.orphanPrices.map(priceRow)}</ul>
            </section>
          )}
        </div>
      )}

      <PriceFormModal
        state={form}
        product={product}
        plans={plans.map((p) => ({ code: p.code, name: p.name }))}
        lookups={lookups}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          onChanged();
        }}
      />
    </Card>
  );
}
