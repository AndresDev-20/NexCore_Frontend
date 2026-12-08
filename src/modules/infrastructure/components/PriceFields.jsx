import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { formatMoney } from '../../../utils/format';
import { parseMoneyInput } from '../../../utils/money-input';
import { BILLING_CYCLES } from '../infrastructure-labels';
import { priceRule } from '../price-utils';

/**
 * Bloque de precio contratado (precio, moneda y periodicidad). Quien lo usa
 * decide si mostrarlo: solo con infrastructure.financial.
 */
export function PriceFields({ register, errors, currencies, contractPrice, currencyCode, hint }) {
  const parsed = parseMoneyInput(contractPrice);
  return (
    <div className="infra-form__grid infra-form__grid--price">
      <Input
        label="Precio contratado"
        inputMode="decimal"
        suffix={currencyCode || undefined}
        placeholder="120.000"
        hint={parsed && currencyCode ? `Se guardará como ${formatMoney(parsed, currencyCode)}.` : hint}
        error={errors.contractPrice?.message}
        {...register('contractPrice', priceRule('contractPrice'))}
      />
      <Select label="Moneda" placeholder="—" options={currencies} error={errors.currencyCode?.message} {...register('currencyCode', priceRule('currencyCode'))} />
      <Select
        label="Periodicidad"
        placeholder="—"
        options={Object.entries(BILLING_CYCLES).map(([value, { label }]) => ({ value, label }))}
        error={errors.billingCycle?.message}
        {...register('billingCycle', priceRule('billingCycle'))}
      />
    </div>
  );
}
