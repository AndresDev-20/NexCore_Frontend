import { addDecimal, compareDecimal, isDecimal, multiplyDecimal } from '../../utils/decimal';
import { normalizeRateInput } from '../../utils/format';
import { parseMoneyInput } from '../../utils/money-input';

/*
 * Cálculos del editor de aplicaciones de un pago (AllocationEditor).
 * Estado del editor: { [documentId]: { cash, rate, withholding, withholdingType, withholdingAmount } }
 * con los textos tal como los escribe la persona. Todo con aritmética exacta (BigInt).
 */

/** Lo que una fila aplica al documento (dinero + retención), en su moneda; null si no hay nada válido. */
export function lineApplied(current) {
  const cash = parseMoneyInput(current.cash);
  const withheld = current.withholding ? parseMoneyInput(current.withholdingAmount) : null;
  let total = null;
  if (isDecimal(cash)) total = cash;
  if (isDecimal(withheld)) total = total ? addDecimal(total, withheld) : withheld;
  return total;
}

/**
 * Convierte el estado del editor en las aplicaciones para la API.
 * docs: los documentos mostrados (para saber su moneda).
 */
export function toAllocations(value, docs, paymentCurrency) {
  const result = [];
  for (const doc of docs) {
    const current = value[doc.id];
    if (!current) continue;
    const cash = parseMoneyInput(current.cash);
    if (isDecimal(cash) && compareDecimal(cash, '0') > 0) {
      const item = { documentId: doc.id, kind: 'cash', amount: cash };
      if (doc.currencyCode !== paymentCurrency) item.exchangeRate = normalizeRateInput(current.rate);
      result.push(item);
    }
    const withheld = current.withholding ? parseMoneyInput(current.withholdingAmount) : null;
    if (isDecimal(withheld) && compareDecimal(withheld, '0') > 0) {
      result.push({ documentId: doc.id, kind: 'withholding', withholdingType: current.withholdingType, amount: withheld });
    }
  }
  return result;
}

/**
 * Lo que el editor consume del pago (con dinero, en la moneda del pago) y si
 * hay errores que impiden guardar.
 */
export function summarize(value, docs, paymentCurrency) {
  let cashTotal = '0.00';
  let invalid = false;
  for (const doc of docs) {
    const current = value[doc.id];
    if (!current) continue;
    const cash = parseMoneyInput(current.cash);
    if (current.cash && cash === null) invalid = true;
    if (current.withholding && current.withholdingAmount && parseMoneyInput(current.withholdingAmount) === null) invalid = true;
    const applied = lineApplied(current);
    if (applied && compareDecimal(applied, doc.balance) > 0) invalid = true;
    if (isDecimal(cash) && compareDecimal(cash, '0') > 0) {
      if (doc.currencyCode === paymentCurrency) cashTotal = addDecimal(cashTotal, cash);
      else {
        const rate = normalizeRateInput(current.rate);
        if (!isDecimal(rate, 6) || compareDecimal(rate, '0', 6) <= 0) invalid = true;
        else cashTotal = addDecimal(cashTotal, multiplyDecimal(cash, rate));
      }
    }
  }
  return { cashTotal, invalid };
}
