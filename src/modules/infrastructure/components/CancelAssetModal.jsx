import { useState } from 'react';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { errorMessage } from '../../../utils/errors';

/**
 * Terminar algo de infraestructura con su fecha (cancelar un servidor o un
 * servicio, transferir o cancelar un dominio). Nada se borra: queda con su
 * historia y se puede reactivar.
 * onConfirm(date) devuelve una promesa; si falla se muestra el error aquí.
 */
export function CancelAssetModal({ open, title, description, dateLabel = 'Fecha', today, minDate, consequence, confirmLabel, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} size="sm" title={title} description={description}>
      {open && (
        <CancelForm
          dateLabel={dateLabel}
          today={today}
          minDate={minDate}
          consequence={consequence}
          confirmLabel={confirmLabel}
          onConfirm={onConfirm}
          onCancel={onClose}
        />
      )}
    </Modal>
  );
}

function CancelForm({ dateLabel, today, minDate, consequence, confirmLabel, onConfirm, onCancel }) {
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const dateError = !date ? 'Elige la fecha' : minDate && date < minDate ? 'No puede ser anterior al último reparto' : null;

  const submit = async (event) => {
    event.preventDefault();
    if (dateError) return;
    setSaving(true);
    setError(null);
    try {
      await onConfirm(date);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="infra-form" onSubmit={submit} noValidate>
      <Input label={dateLabel} type="date" required min={minDate ?? undefined} value={date} onChange={(e) => setDate(e.target.value)} error={dateError ?? undefined} data-autofocus />
      {consequence && <Alert tone="warning">{consequence}</Alert>}
      {error && (
        <Alert tone="danger" title="No se pudo guardar">
          {error}
        </Alert>
      )}
      <div className="infra-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Volver
        </Button>
        <Button type="submit" variant="danger" loading={saving}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  );
}
