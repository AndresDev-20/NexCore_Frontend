import { useForm } from 'react-hook-form';
import { revokeInstallation } from '../../../api/installations.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';

/** Revocar una instalación (final): sus credenciales dejan de servir. Exige motivo. */
export function RevokeInstallationModal({ installation, open, onClose, onRevoked }) {
  return (
    <Modal open={open} onClose={onClose} size="md" title={`¿Revocar ${installation.name}?`}>
      {open && <RevokeForm installation={installation} onCancel={onClose} onRevoked={onRevoked} />}
    </Modal>
  );
}

function RevokeForm({ installation, onCancel, onRevoked }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { reason: '' } });

  const onSubmit = async ({ reason }) => {
    try {
      await revokeInstallation(installation.id, { reason: reason.trim() });
      toast.success(`${installation.name} quedó revocada.`);
      onRevoked();
    } catch (error) {
      if (applyServerErrors(error, setError, ['reason'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo revocar' });
    }
  };

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Alert tone="danger" title="No se puede deshacer">
        Sus credenciales dejan de servir de inmediato: el producto ya no podrá enviar su manifiesto, su heartbeat ni pedir licencias, y seguirá con la última licencia guardada
        hasta que pase a solo lectura. Las licencias y su historial se conservan. Para volver a conectarlo, crea otra instalación.
      </Alert>
      <Textarea
        label="Motivo"
        required
        rows={2}
        data-autofocus
        placeholder="El cliente terminó el contrato"
        error={errors.reason?.message}
        {...register('reason', { validate: (v) => (v.trim().length >= 3 && v.trim().length <= 500) || 'Entre 3 y 500 caracteres' })}
      />
      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" loading={isSubmitting}>
          Revocar
        </Button>
      </div>
    </form>
  );
}
