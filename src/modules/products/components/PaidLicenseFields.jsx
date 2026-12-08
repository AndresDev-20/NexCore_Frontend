import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { PLAN_LABELS, priceText } from '../product-labels';

/**
 * Campos de una licencia paga (activar y suscribir): precio, desde cuándo se
 * cobra y contrato (uno de suscripción nuevo o uno abierto del cliente).
 * product: { prices, plans } de /lookups/licenses · contracts: del cliente.
 */
export function PaidLicenseFields({ register, errors, product, contracts, contractMode, selectedPrice }) {
  const planName = (code) => product?.plans.find((p) => p.code === code)?.name ?? PLAN_LABELS[code];
  const prices = (product?.prices ?? []).map((p) => ({ value: p.id, label: `${planName(p.planCode)} · ${priceText(p)}` }));

  return (
    <>
      {prices.length === 0 ? (
        <p className="prd-muted prd-muted--warning">Este producto no tiene precios activos: agrégalos en su ficha para activar licencias pagas.</p>
      ) : (
        <div className="prd-form__grid">
          <Select
            label="Precio"
            required
            placeholder="Elige el plan y su precio"
            options={prices}
            error={errors.priceId?.message}
            {...register('priceId', { required: 'Elige el precio' })}
          />
          <Input
            label="Se cobra desde"
            type="date"
            required
            hint="Inicio del primer período. Puede ser una fecha pasada."
            error={errors.startDate?.message}
            {...register('startDate', { required: 'Indica desde cuándo se cobra' })}
          />
        </div>
      )}
      {selectedPrice && (
        <p className="prd-muted">
          Plan {planName(selectedPrice.planCode)}: {priceText(selectedPrice)}. Las cuentas por cobrar se generan en Contratos › Cobros, como borradores que Finanzas
          emite.
        </p>
      )}

      <fieldset className="prd-choice">
        <legend>Contrato</legend>
        <label className="prd-choice__option">
          <input type="radio" value="new" {...register('contractMode')} />
          <span>
            Crear un contrato de suscripción nuevo
            <small>Queda activo desde la fecha de inicio, con el servicio recurrente del precio elegido.</small>
          </span>
        </label>
        <label className={`prd-choice__option${contracts.length ? '' : ' prd-choice__option--disabled'}`}>
          <input type="radio" value="existing" disabled={!contracts.length} {...register('contractMode')} />
          <span>
            Agregarlo a un contrato existente del cliente
            <small>{contracts.length ? 'Se le agrega el servicio recurrente.' : 'El cliente no tiene contratos abiertos.'}</small>
          </span>
        </label>
        {contractMode === 'existing' && contracts.length > 0 && (
          <Select
            label="Contrato"
            required
            placeholder="Elige el contrato"
            options={contracts.map((c) => ({ value: c.id, label: `${c.code} · ${c.title}` }))}
            error={errors.contractId?.message}
            {...register('contractId', { validate: (v, values) => values.contractMode !== 'existing' || Boolean(v) || 'Elige el contrato' })}
          />
        )}
      </fieldset>
    </>
  );
}
