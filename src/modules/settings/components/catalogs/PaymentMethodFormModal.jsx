import { useForm } from 'react-hook-form';
import { createPaymentMethod, updatePaymentMethod } from '../../../../api/catalogs.api';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Form/Input';
import { Select } from '../../../../components/Form/Select';
import { Textarea } from '../../../../components/Form/Textarea';
import { Modal } from '../../../../components/Modal/Modal';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { applyServerErrors, dirtyValues } from '../../../../utils/forms';
import { PAYMENT_METHOD_TYPES } from './payment-method-types';

const TYPE_OPTIONS = Object.entries(PAYMENT_METHOD_TYPES).map(([value, { label }]) => ({ value, label }));

/** state: { mode: 'create' } | { mode: 'edit', method } */
export function PaymentMethodFormModal({ state, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="sm"
      title={editing ? 'Editar método de pago' : 'Nuevo método de pago'}
      description="Cómo se paga o se cobra (no la cuenta donde entra el dinero)."
    >
      {state && (
        <PaymentMethodForm
          key={state.method?.id ?? 'new'}
          method={state.method}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function PaymentMethodForm({ method, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(method);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      name: method?.name ?? '',
      type: method?.type ?? 'bank_transfer',
      description: method?.description ?? '',
    },
  });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        await updatePaymentMethod(method.id, dirtyValues(dirtyFields, values));
        toast.success(`"${values.name.trim()}" se actualizó.`);
      } else {
        await createPaymentMethod({
          name: values.name,
          type: values.type,
          description: values.description || undefined,
        });
        toast.success(`Método de pago "${values.name.trim()}" creado.`);
      }
      onSaved();
    } catch (error) {
      if (error.status === 409) {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      if (!applyServerErrors(error, setError, ['name', 'type', 'description'])) {
        toast.error(errorMessage(error), { title: 'No se pudo guardar el método de pago' });
      }
    }
  };

  return (
    <form className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Input
        label="Nombre"
        required
        maxLength={60}
        placeholder="Bre-B, Bancolombia a la mano…"
        error={errors.name?.message}
        {...register('name', {
          validate: (value) => value.trim().length >= 2 || 'El nombre debe tener al menos 2 caracteres',
        })}
      />
      <Select label="Tipo" options={TYPE_OPTIONS} error={errors.type?.message} {...register('type')} />
      <Textarea
        label="Descripción"
        rows={2}
        error={errors.description?.message}
        {...register('description', { maxLength: { value: 255, message: 'Máximo 255 caracteres' } })}
      />
      <div className="settings-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {editing ? 'Guardar cambios' : 'Crear'}
        </Button>
      </div>
    </form>
  );
}
