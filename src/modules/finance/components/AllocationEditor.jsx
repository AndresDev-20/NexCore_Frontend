import { AlertTriangle, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listDocuments } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { compareDecimal, isDecimal, minDecimal, multiplyDecimal, subtractDecimal } from '../../../utils/decimal';
import { formatDateOnly, formatMoney, formatNumber, normalizeRateInput } from '../../../utils/format';
import { parseMoneyInput } from '../../../utils/money-input';
import { DOCUMENT_KINDS, PAYMENT_DIRECTIONS, WITHHOLDING_TYPES } from '../finance-documents';
import { lineApplied } from '../allocation-utils';

/**
 * Reparte un pago entre los documentos abiertos de un tercero.
 *
 * value: { [documentId]: { cash, rate, withholding, withholdingType, withholdingAmount } }
 * (textos tal como los escribe la persona). Con `toAllocations` se convierte a
 * lo que espera la API y con `summarize` se calcula lo aplicado (BigInt).
 *
 * available: lo que queda del pago para aplicar con dinero (texto decimal) o
 * null si aún no hay monto.
 */
export function AllocationEditor({ direction, partyId, paymentCurrency, available, value, onChange, onDocuments, excludeIds = [] }) {
  const config = PAYMENT_DIRECTIONS[direction];
  const docConfig = DOCUMENT_KINDS[config.docKind];
  const [state, setState] = useState({ key: null, docs: [] });
  const key = `${direction}|${partyId}`;

  useEffect(() => {
    if (!partyId) return undefined;
    let active = true;
    listDocuments(config.docKind, { status: 'open', [config.partyField]: partyId, limit: 100, sort: 'dueDate', order: 'asc' })
      .then(({ rows }) => {
        if (!active) return;
        setState({ key, docs: rows });
        onDocuments?.(rows);
      })
      .catch(() => active && setState({ key, docs: [] }));
    return () => {
      active = false;
    };
  }, [key, partyId, config, onDocuments]);

  if (!partyId) return <p className="finance-note">Elige el {config.partyLabel.toLowerCase()} para ver sus {docConfig.plural} abiertas.</p>;
  if (state.key !== key) return <Skeleton height="120px" />;

  const docs = state.docs.filter((d) => !excludeIds.includes(d.id));
  if (docs.length === 0) {
    return (
      <Alert tone="info" title={`Sin ${docConfig.plural} abiertas`}>
        Todo el monto quedará como saldo a favor del {config.partyLabel.toLowerCase()} y podrás aplicarlo después.
      </Alert>
    );
  }

  const row = (id) => value[id] ?? { cash: '', rate: '', withholding: false, withholdingType: 'income_tax', withholdingAmount: '' };
  const update = (id, changes) => onChange({ ...value, [id]: { ...row(id), ...changes } });

  // Distribuir: del vencimiento más antiguo al más reciente, solo en la misma moneda del pago.
  const distribute = () => {
    if (!available || compareDecimal(available, '0') <= 0) return;
    let remaining = available;
    const next = { ...value };
    for (const doc of docs) {
      if (doc.currencyCode !== paymentCurrency) continue;
      const current = row(doc.id);
      const withheld = current.withholding ? parseMoneyInput(current.withholdingAmount) : null;
      const balance = isDecimal(withheld) ? subtractDecimal(doc.balance, withheld) : doc.balance;
      const take = compareDecimal(remaining, '0') > 0 && compareDecimal(balance, '0') > 0 ? minDecimal(remaining, balance) : '0.00';
      next[doc.id] = { ...current, cash: compareDecimal(take, '0') > 0 ? formatNumber(take, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '' };
      remaining = subtractDecimal(remaining, take);
    }
    onChange(next);
  };

  return (
    <div className="finance-alloc">
      <div className="finance-alloc__head">
        <p className="finance-alloc__title">{config.docsLabel}</p>
        <Button variant="ghost" size="sm" icon={Wand2} onClick={distribute} disabled={!available || compareDecimal(available, '0') <= 0}>
          Distribuir
        </Button>
      </div>
      <ul className="finance-alloc__list">
        {docs.map((doc) => {
          const current = row(doc.id);
          const cross = doc.currencyCode !== paymentCurrency;
          const cash = parseMoneyInput(current.cash);
          const rate = normalizeRateInput(current.rate);
          const converted = cross && isDecimal(cash) && isDecimal(rate, 6) && compareDecimal(rate, '0', 6) > 0 ? multiplyDecimal(cash, rate) : null;
          const lineTotal = lineApplied(current);
          const over = lineTotal && compareDecimal(lineTotal, doc.balance) > 0;
          return (
            <li key={doc.id} className={`finance-alloc__item${cash || current.withholding ? ' finance-alloc__item--active' : ''}`}>
              <div className="finance-alloc__doc">
                <span className="finance-cell">
                  <span className="finance-cell__main">
                    <span className="finance-code">{doc.code}</span> {doc.concept}
                  </span>
                  <span className="finance-cell__meta">
                    Vence {formatDateOnly(doc.dueDate)}
                    {doc.isOverdue && (
                      <span className="finance-overdue">
                        {' '}
                        · <AlertTriangle aria-hidden="true" /> vencida
                      </span>
                    )}
                  </span>
                </span>
                <span className="finance-cell finance-cell--end">
                  <span className="finance-cell__meta">Saldo</span>
                  <span className="finance-cell__main tabular-nums">{formatMoney(doc.balance, doc.currencyCode)}</span>
                </span>
              </div>
              <div className="finance-alloc__inputs">
                <Input
                  label="Aplicar"
                  inputMode="decimal"
                  suffix={doc.currencyCode}
                  placeholder="0"
                  value={current.cash}
                  error={over ? 'Supera el saldo' : current.cash && cash === null ? 'Valor inválido' : undefined}
                  onChange={(e) => update(doc.id, { cash: e.target.value })}
                />
                {cross && (
                  <Input
                    label={`Tasa ${doc.currencyCode} → ${paymentCurrency}`}
                    inputMode="decimal"
                    placeholder="Obligatoria"
                    value={current.rate}
                    hint={converted ? `= ${formatMoney(converted, paymentCurrency)}` : undefined}
                    error={cash && !current.rate ? 'Escribe la tasa usada' : current.rate && !isDecimal(rate, 6) ? 'Máximo 6 decimales' : undefined}
                    onChange={(e) => update(doc.id, { rate: e.target.value })}
                  />
                )}
                <label className="finance-alloc__toggle">
                  <Switch checked={current.withholding} label="Retención" onChange={(next) => update(doc.id, { withholding: next })} />
                  <span>Retención</span>
                </label>
              </div>
              {current.withholding && (
                <div className="finance-alloc__inputs finance-alloc__inputs--withholding">
                  <Select
                    label="Tipo de retención"
                    value={current.withholdingType}
                    options={Object.entries(WITHHOLDING_TYPES).map(([v, label]) => ({ value: v, label }))}
                    onChange={(e) => update(doc.id, { withholdingType: e.target.value })}
                  />
                  <Input
                    label="Valor retenido"
                    inputMode="decimal"
                    suffix={doc.currencyCode}
                    placeholder="0"
                    hint="Salda el documento sin dinero."
                    value={current.withholdingAmount}
                    error={current.withholdingAmount && parseMoneyInput(current.withholdingAmount) === null ? 'Valor inválido' : undefined}
                    onChange={(e) => update(doc.id, { withholdingAmount: e.target.value })}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
