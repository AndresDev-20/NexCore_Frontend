import { useState } from 'react';
import { changeRecurringServiceStatus } from '../../../api/contracts.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';

const ACTIONS = {
  pause: {
    status: 'paused',
    title: 'Pausar el servicio',
    message: () => 'Mientras esté pausado no se generan sus cobros.',
    confirm: 'Pausar',
    date: 'Pausado desde',
    done: 'quedó pausado',
  },
  resume: {
    status: 'active',
    title: 'Reanudar el servicio',
    message: (s) =>
      `Vuelve a cobrarse. Los períodos que empezaron durante la pausa (desde el ${formatDateOnly(s.pausedOn)}) no se cobran: el próximo cobro será el primer período que empiece desde hoy.`,
    confirm: 'Reanudar',
    done: 'se reanudó',
  },
  end: {
    status: 'ended',
    title: 'Terminar el servicio',
    message: () => 'Es definitivo: ya no se cobra. Los cobros ya generados se conservan.',
    confirm: 'Terminar servicio',
    date: 'Terminado el',
    danger: true,
    done: 'quedó terminado',
  },
};

/** Pausar, reanudar o terminar un servicio. action: { kind: 'pause' | 'resume' | 'end', service } */
export function ServiceStatusModal({ action, today, onClose, onSaved }) {
  const config = action ? ACTIONS[action.kind] : null;
  return (
    <Modal open={Boolean(config)} onClose={onClose} size="sm" title={config?.title ?? ''} description={action?.service.name}>
      {config && <StatusForm key={`${action.kind}-${action.service.id}`} config={config} service={action.service} today={today} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function StatusForm({ config, service, today, onCancel, onSaved }) {
  const toast = useToast();
  const [date, setDate] = useState(today);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    if (config.date && !date) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await changeRecurringServiceStatus(service.id, { status: config.status, ...(config.date ? { date } : {}) });
      toast.success(`"${saved.name}" ${config.done}.`);
      onSaved(saved);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <form className="ctr-form" onSubmit={submit} noValidate>
      <p className="ctr-empty">{config.message(service)}</p>
      {config.date && <Input label={config.date} type="date" required data-autofocus value={date} onChange={(e) => setDate(e.target.value)} error={date ? undefined : 'Elige la fecha'} />}
      {error && (
        <Alert tone="danger" title="No se pudo cambiar el estado">
          {error}
        </Alert>
      )}
      <div className="ctr-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          Volver
        </Button>
        <Button type="submit" variant={config.danger ? 'danger' : 'primary'} loading={saving}>
          {config.confirm}
        </Button>
      </div>
    </form>
  );
}
