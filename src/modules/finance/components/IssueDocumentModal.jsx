import { useState } from 'react';
import { issueDocument } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { formatDateOnly, formatMoney, normalizeRateInput } from '../../../utils/format';
import { DOCUMENT_KINDS } from '../finance-documents';

/**
 * Emitir un borrador (finance.approve): recibe su código, se fija la tasa a la
 * moneda base y desde ahí sus importes no cambian.
 */
export function IssueDocumentModal({ kind, doc, baseCurrency, onClose, onIssued }) {
  const config = DOCUMENT_KINDS[kind];
  return (
    <Modal open={Boolean(doc)} onClose={onClose} size="sm" title={`¿Emitir la ${config.singular}?`}>
      {doc && <IssueForm config={config} doc={doc} baseCurrency={baseCurrency} onCancel={onClose} onIssued={onIssued} />}
    </Modal>
  );
}

function IssueForm({ config, doc, baseCurrency, onCancel, onIssued }) {
  const foreign = doc.currencyCode !== baseCurrency;
  const [rate, setRate] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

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
      const issued = await issueDocument(config.kind, doc.id, value ? { exchangeRate: normalizeRateInput(value) } : {});
      onIssued(issued);
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
      setBusy(false);
    }
  };

  return (
    <form className="finance-form" onSubmit={submit} noValidate>
      <dl className="finance-facts">
        <div>
          <dt>{config.partyLabel}</dt>
          <dd>{doc[config.partyAs]?.name}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd className="tabular-nums">{formatMoney(doc.total, doc.currencyCode)}</dd>
        </div>
        <div>
          <dt>Emisión · vencimiento</dt>
          <dd>
            {formatDateOnly(doc.issueDate)} · {formatDateOnly(doc.dueDate)}
          </dd>
        </div>
      </dl>
      <Alert tone="warning">Al emitirla recibe su código y ya no se podrán cambiar sus importes, el {config.partyLabel.toLowerCase()}, la moneda ni las fechas.</Alert>
      {foreign ? (
        <Input
          label={`Tasa ${doc.currencyCode} → ${baseCurrency}`}
          inputMode="decimal"
          data-autofocus
          placeholder="Vacía: se usa la registrada del día de emisión"
          hint="Si no hay una tasa registrada en Monedas para esa fecha, escríbela aquí."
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
          Emitir
        </Button>
      </div>
    </form>
  );
}
