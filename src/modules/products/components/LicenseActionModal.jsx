import { useForm } from 'react-hook-form';
import { cancelLicense, reactivateLicense, suspendLicense } from '../../../api/licenses.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';

const ACTIONS = {
  suspend: {
    title: 'Suspender licencia',
    confirm: 'Suspender',
    tone: 'danger',
    call: suspendLicense,
    done: 'La licencia quedó suspendida: el producto pasará a solo lectura.',
    alert: { tone: 'warning', title: 'Los cobros siguen', text: 'Suspender es una decisión sobre el uso: el servicio recurrente sigue generando cobros. Para dejar de cobrar, cancela la licencia.' },
    reasonRequired: true,
  },
  reactivate: {
    title: 'Reactivar licencia',
    confirm: 'Reactivar',
    tone: 'primary',
    call: reactivateLicense,
    done: 'La licencia está activa de nuevo.',
    alert: { tone: 'info', title: 'Vuelve a funcionar', text: 'Una licencia paga vuelve a «Activa»; una de prueba, a «Prueba» si aún no venció. Si tiene cobros vencidos, el proceso de pagos la volverá a marcar.' },
    reasonRequired: false,
  },
  cancel: {
    title: 'Cancelar licencia',
    confirm: 'Cancelar licencia',
    tone: 'danger',
    call: cancelLicense,
    done: 'La licencia quedó cancelada y su cobro recurrente terminó.',
    alert: { tone: 'danger', title: 'No se puede deshacer', text: 'El producto pasa a solo lectura y su servicio recurrente deja de generar cobros desde esa fecha. El contrato se gestiona aparte en Contratos. La cuenta podrá recibir otra licencia.' },
    reasonRequired: true,
  },
};

/** Suspender, reactivar o cancelar una licencia (licenses.manage). action: 'suspend' | 'reactivate' | 'cancel' */
export function LicenseActionModal({ license, action, onClose, onDone }) {
  const config = action ? ACTIONS[action] : null;
  return (
    <Modal open={Boolean(action)} onClose={onClose} size="md" title={config?.title}>
      {config && <ActionForm key={action} license={license} action={action} config={config} onCancel={onClose} onDone={onDone} />}
    </Modal>
  );
}

function ActionForm({ license, action, config, onCancel, onDone }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { reason: '', date: today } });

  const onSubmit = async ({ reason, date }) => {
    const body = {};
    if (reason.trim()) body.reason = reason.trim();
    if (action === 'cancel') body.date = date;
    try {
      const saved = await config.call(license.id, body);
      toast.success(config.done);
      onDone(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, ['reason', 'date'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo completar' });
    }
  };

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Alert tone={config.alert.tone} title={config.alert.title}>
        {config.alert.text}
      </Alert>
      {action === 'cancel' && (
        <Input
          label="Fecha de cancelación"
          type="date"
          required
          min={license.startsOn}
          error={errors.date?.message}
          {...register('date', { validate: (v) => (v ? v >= license.startsOn || 'No puede ser anterior al inicio de la licencia' : 'Indica la fecha') })}
        />
      )}
      <Textarea
        label={config.reasonRequired ? 'Motivo' : 'Motivo (opcional)'}
        required={config.reasonRequired}
        rows={2}
        data-autofocus
        error={errors.reason?.message}
        {...register('reason', {
          validate: (v) => {
            const t = v.trim();
            if (!t) return config.reasonRequired ? 'Escribe el motivo' : true;
            return (t.length >= 3 && t.length <= 500) || 'Entre 3 y 500 caracteres';
          },
        })}
      />
      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Volver
        </Button>
        <Button type="submit" variant={config.tone === 'danger' ? 'danger' : 'primary'} loading={isSubmitting}>
          {config.confirm}
        </Button>
      </div>
    </form>
  );
}
