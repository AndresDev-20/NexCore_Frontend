import { AtSign, Briefcase, Phone, UserRound } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { createClientContact, updateClientContact } from '../../../api/client-contacts.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';

const FIELDS = ['fullName', 'jobTitle', 'email', 'phone', 'notes', 'isPrimary'];

/**
 * Crear o editar un contacto del cliente.
 * state: { mode: 'create', clientId, isFirst } | { mode: 'edit', contact }
 */
export function ContactFormModal({ state, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="md" title={editing ? 'Editar contacto' : 'Nuevo contacto'}>
      {state && <ContactForm key={state.contact?.id ?? 'new'} state={state} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ContactForm({ state, onCancel, onSaved }) {
  const toast = useToast();
  const { contact } = state;
  const editing = Boolean(contact);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      fullName: contact?.fullName ?? '',
      jobTitle: contact?.jobTitle ?? '',
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      notes: contact?.notes ?? '',
      isPrimary: contact?.isPrimary ?? false,
    },
  });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((f) => dirtyFields[f]).map((f) => [f, values[f]]));
        await updateClientContact(contact.id, changes);
        toast.success(`"${values.fullName.trim()}" se actualizó.`);
      } else {
        await createClientContact(state.clientId, values);
        toast.success(`"${values.fullName.trim()}" se agregó como contacto.`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el contacto' });
    }
  };

  // El principal no se desmarca: se elige otro (regla del backend).
  const lockPrimary = editing && contact.isPrimary;

  return (
    <form className="client-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="client-form__grid">
        <Input
          label="Nombre completo"
          icon={UserRound}
          required
          data-autofocus
          error={errors.fullName?.message}
          {...register('fullName', {
            validate: (value) => {
              const length = value.trim().length;
              return (length >= 2 && length <= 120) || 'El nombre debe tener entre 2 y 120 caracteres';
            },
          })}
        />
        <Input label="Cargo" icon={Briefcase} placeholder="Gerente de compras" error={errors.jobTitle?.message} {...register('jobTitle')} />
        <Input label="Correo" type="email" icon={AtSign} error={errors.email?.message} {...register('email')} />
        <Input label="Teléfono" type="tel" icon={Phone} error={errors.phone?.message} {...register('phone')} />
        <Textarea
          label="Notas"
          rows={2}
          className="client-form__full"
          error={errors.notes?.message}
          {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })}
        />
      </div>

      {state.isFirst ? (
        <p className="contact-form__note">Es el primer contacto del cliente: quedará como contacto principal.</p>
      ) : (
        <label className={`contact-form__primary${lockPrimary ? ' contact-form__primary--locked' : ''}`}>
          <input type="checkbox" disabled={lockPrimary} {...register('isPrimary')} />
          <span>
            Contacto principal
            <small>
              {lockPrimary
                ? 'Para cambiarlo, marca a otro contacto como principal.'
                : 'Reemplaza al contacto principal actual.'}
            </small>
          </span>
        </label>
      )}

      <div className="client-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Agregar contacto'}
        </Button>
      </div>
    </form>
  );
}
