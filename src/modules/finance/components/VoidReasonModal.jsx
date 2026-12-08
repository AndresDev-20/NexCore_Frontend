import { useState } from 'react';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';

/**
 * Anular un registro financiero confirmado (finance.void). Nada se borra: se
 * pide el motivo y el backend crea el movimiento compensatorio cuando aplica.
 *
 * onConfirm(reason) debe lanzar el error para mostrarlo aquí.
 */
export function VoidReasonModal({ open, title, description, consequence, confirmLabel = 'Anular', onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} size="sm" title={title} description={description}>
      {open && <VoidForm consequence={consequence} confirmLabel={confirmLabel} onConfirm={onConfirm} onCancel={onClose} />}
    </Modal>
  );
}

function VoidForm({ consequence, confirmLabel, onConfirm, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const trimmed = reason.trim();

  const submit = async (event) => {
    event.preventDefault();
    if (trimmed.length < 5) {
      setError('Escribe el motivo (mínimo 5 caracteres)');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(trimmed);
    } catch (err) {
      setError(err.details?.[0]?.message ?? err.message);
      setBusy(false);
    }
  };

  return (
    <form className="finance-form" onSubmit={submit} noValidate>
      {consequence && <Alert tone="warning">{consequence}</Alert>}
      <Textarea
        label="Motivo de la anulación"
        required
        rows={3}
        data-autofocus
        maxLength={500}
        placeholder="Por ejemplo: se registró en la cuenta equivocada"
        value={reason}
        error={error}
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}
