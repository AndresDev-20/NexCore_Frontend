import { useState } from 'react';
import { allocatePayment, confirmPayment } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { compareDecimal, subtractDecimal } from '../../../utils/decimal';
import { formatDateOnly, formatMoney, normalizeRateInput } from '../../../utils/format';
import { PAYMENT_DIRECTIONS } from '../finance-documents';
import { summarize, toAllocations } from '../allocation-utils';
import { AllocationEditor } from './AllocationEditor';

/** Confirmar un borrador (finance.approve): código RC/CE, tasa a la moneda base y aplicación a los documentos. */
export function ConfirmPaymentModal({ payment, baseCurrency, onClose, onConfirmed }) {
  return (
    <Modal open={Boolean(payment)} onClose={onClose} size="sm" title={`¿Confirmar el ${payment ? PAYMENT_DIRECTIONS[payment.direction].label.toLowerCase() : 'pago'}?`}>
      {payment && <ConfirmForm payment={payment} baseCurrency={baseCurrency} onCancel={onClose} onConfirmed={onConfirmed} />}
    </Modal>
  );
}

function ConfirmForm({ payment, baseCurrency, onCancel, onConfirmed }) {
  const foreign = payment.currencyCode !== baseCurrency;
  const [rate, setRate] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const party = payment.client ?? payment.vendor;

  const submit = async (event) => {
    event.preventDefault();
    const value = rate.trim();
    if (value && !/^\d{1,12}([.,]\d{1,6})?$/.test(value)) {
      setError('Escribe la tasa con máximo 6 decimales');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onConfirmed(await confirmPayment(payment.id, value ? { exchangeRate: normalizeRateInput(value) } : {}));
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
      setBusy(false);
    }
  };

  return (
    <form className="finance-form" onSubmit={submit} noValidate>
      <dl className="finance-facts">
        <div>
          <dt>{PAYMENT_DIRECTIONS[payment.direction].partyLabel}</dt>
          <dd>{party?.name}</dd>
        </div>
        <div>
          <dt>Monto</dt>
          <dd className="tabular-nums">{formatMoney(payment.amount, payment.currencyCode)}</dd>
        </div>
        <div>
          <dt>Cuenta · fecha</dt>
          <dd>
            {payment.account?.name} · {formatDateOnly(payment.paymentDate)}
          </dd>
        </div>
        <div>
          <dt>Documentos</dt>
          <dd>{payment.allocations.length ? `${new Set(payment.allocations.map((a) => a.document?.id)).size} aplicado(s)` : 'Ninguno: todo queda como saldo a favor'}</dd>
        </div>
      </dl>
      <Alert tone="warning">Al confirmarlo, el dinero cuenta en el saldo de la cuenta y los documentos bajan su saldo. Ya no se edita: si algo está mal, se anula.</Alert>
      {foreign ? (
        <Input
          label={`Tasa ${payment.currencyCode} → ${baseCurrency}`}
          inputMode="decimal"
          data-autofocus
          placeholder="Vacía: se usa la registrada del día del pago"
          value={rate}
          error={error}
          onChange={(e) => setRate(e.target.value)}
        />
      ) : (
        error && <Alert tone="danger">{error}</Alert>
      )}
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          Confirmar
        </Button>
      </div>
    </form>
  );
}

/** Aplicar el saldo a favor de un pago confirmado a otros documentos del mismo tercero (finance.approve). */
export function AllocateUnappliedModal({ payment, onClose, onAllocated }) {
  return (
    <Modal open={Boolean(payment)} onClose={onClose} size="lg" title="Aplicar saldo a favor" description="Usa lo que quedó sin aplicar de este pago para saldar otros documentos del mismo tercero.">
      {payment && <AllocateForm payment={payment} onCancel={onClose} onAllocated={onAllocated} />}
    </Modal>
  );
}

function AllocateForm({ payment, onCancel, onAllocated }) {
  const [value, setValue] = useState({});
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const party = payment.client ?? payment.vendor;
  const { cashTotal, invalid } = summarize(value, docs, payment.currencyCode);
  const remaining = subtractDecimal(payment.unapplied, cashTotal);
  const over = compareDecimal(remaining, '0') < 0;
  const allocations = toAllocations(value, docs, payment.currencyCode);

  const submit = async (event) => {
    event.preventDefault();
    if (!allocations.length) {
      setError('Indica cuánto aplicar al menos a un documento');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      onAllocated(await allocatePayment(payment.id, allocations));
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
      setBusy(false);
    }
  };

  return (
    <form className="finance-form" onSubmit={submit} noValidate>
      <AllocationEditor
        direction={payment.direction}
        partyId={party?.id}
        paymentCurrency={payment.currencyCode}
        available={payment.unapplied}
        value={value}
        onChange={setValue}
        onDocuments={setDocs}
      />
      <div className={`finance-alloc__summary${over ? ' finance-alloc__summary--error' : ''}`} aria-live="polite">
        <span>
          Disponible <strong className="tabular-nums">{formatMoney(payment.unapplied, payment.currencyCode)}</strong>
        </span>
        <span>
          A aplicar <strong className="tabular-nums">{formatMoney(cashTotal, payment.currencyCode)}</strong>
        </span>
        <span>
          {over ? 'Excede en' : 'Seguirá a favor'}{' '}
          <strong className="tabular-nums">{formatMoney(over ? subtractDecimal(cashTotal, payment.unapplied) : remaining, payment.currencyCode)}</strong>
        </span>
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy} disabled={invalid || over}>
          Aplicar
        </Button>
      </div>
    </form>
  );
}
