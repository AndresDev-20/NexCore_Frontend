import { useState } from 'react';
import { changeContractStatus } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';

/** Textos de cada cambio de estado. `resume` = suspendido → activo. */
const ACTIONS = {
  activate: {
    status: 'active',
    title: 'Activar el contrato',
    message: (c) => `Desde su inicio (${formatDateOnly(c.startDate)}) el contrato queda vigente y sus servicios recurrentes se podrán cobrar.`,
    confirm: 'Activar',
  },
  resume: { status: 'active', title: 'Reanudar el contrato', message: () => 'Vuelve a estar activo y sus servicios se cobran de nuevo.', confirm: 'Reanudar' },
  suspend: {
    status: 'suspended',
    title: 'Suspender el contrato',
    message: () => 'Mientras esté suspendido no se generan cobros de sus servicios. Se puede reanudar después.',
    confirm: 'Suspender',
    danger: true,
  },
  end: {
    status: 'ended',
    title: 'Terminar el contrato',
    message: () => 'Es definitivo: sus servicios recurrentes terminan en la misma fecha. Una renovación se registra como otro contrato.',
    confirm: 'Terminar contrato',
    danger: true,
    date: 'Terminado el',
  },
  cancel: {
    status: 'cancelled',
    title: 'Cancelar el contrato',
    message: () => 'Es definitivo: sus servicios recurrentes terminan en la misma fecha. Los cobros ya emitidos se conservan.',
    confirm: 'Cancelar contrato',
    danger: true,
    date: 'Cancelado el',
    reason: true,
  },
};

/**
 * Cambio de estado de un contrato. action: 'activate' | 'resume' | 'suspend' | 'end' | 'cancel'
 * onSaved(contract)
 */
export function ContractStatusModal({ contract, action, today, onClose, onSaved }) {
  const config = action ? ACTIONS[action] : null;
  return (
    <Modal open={Boolean(config)} onClose={onClose} size="sm" title={config?.title ?? ''} description={contract ? `${contract.code} · ${contract.title}` : undefined}>
      {config && <StatusForm key={action} contract={contract} config={config} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function StatusForm({ contract, config, today, onCancel, onSaved }) {
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const needsStart = config.status === 'active' && contract.status === 'draft' && !contract.startDate;
  const dateError = config.date && (!date ? 'Elige la fecha' : config.status === 'ended' && contract.startDate && date < contract.startDate ? 'No puede ser anterior al inicio' : null);
  const reasonError = config.reason && (reason.trim().length < 5 ? 'Escribe el motivo (mínimo 5 caracteres)' : reason.trim().length > 500 ? 'Máximo 500 caracteres' : null);

  const submit = async (event) => {
    event.preventDefault();
    setTouched(true);
    if (needsStart || dateError || reasonError) return;
    setSaving(true);
    setError(null);
    try {
      const body = { status: config.status };
      if (config.date) body.date = date;
      if (config.reason) body.reason = reason.trim();
      onSaved(await changeContractStatus(contract.id, body));
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="ctr-form" onSubmit={submit} noValidate>
      {needsStart ? (
        <Alert tone="warning" title="Falta la fecha de inicio">
          Edita el contrato y escribe su fecha de inicio antes de activarlo.
        </Alert>
      ) : (
        <p className="ctr-empty">{config.message(contract)}</p>
      )}
      {config.date && <Input label={config.date} type="date" required data-autofocus value={date} onChange={(e) => setDate(e.target.value)} error={touched ? dateError ?? undefined : undefined} />}
      {config.reason && (
        <Textarea label="Motivo" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} error={touched ? reasonError ?? undefined : undefined} />
      )}
      {error && (
        <Alert tone="danger" title="No se pudo cambiar el estado">
          {error}
        </Alert>
      )}
      <div className="ctr-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Volver
        </Button>
        <Button type="submit" variant={config.danger ? 'danger' : 'primary'} loading={saving} disabled={needsStart}>
          {config.confirm}
        </Button>
      </div>
    </form>
  );
}
