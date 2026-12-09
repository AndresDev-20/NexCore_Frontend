import { useForm } from 'react-hook-form';
import { createCategory, updateCategory } from '../../../../api/catalogs.api';
import { Alert } from '../../../../components/Alert/Alert';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Form/Input';
import { Select } from '../../../../components/Form/Select';
import { Textarea } from '../../../../components/Form/Textarea';
import { Modal } from '../../../../components/Modal/Modal';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { applyServerErrors, dirtyValues } from '../../../../utils/forms';

const TYPES = [
  { value: 'income', label: 'Ingreso' },
  { value: 'expense', label: 'Gasto del negocio' },
  { value: 'personal', label: 'Gasto personal' },
];
const TYPE_LABEL = { income: 'ingreso', expense: 'gasto del negocio', personal: 'gasto personal' };

/**
 * state:
 *  { mode: 'create', parent: null }      → categoría de primer nivel
 *  { mode: 'create', parent: categoria } → subcategoría (hereda el tipo)
 *  { mode: 'edit', category }            → renombrar / descripción
 */
export function CategoryFormModal({ state, type, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  const parent = state?.parent ?? null;

  let title = 'Nueva categoría';
  if (editing) title = 'Editar categoría';
  else if (parent) title = 'Nueva subcategoría';

  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="sm"
      title={title}
      description={
        parent && !editing
          ? `Dentro de "${parent.name}". Será de ${TYPE_LABEL[parent.type]}, como su categoría padre.`
          : undefined
      }
    >
      {state && (
        <CategoryForm
          key={`${state.mode}-${state.category?.id ?? parent?.id ?? 'root'}`}
          editing={editing}
          category={state.category}
          parent={parent}
          defaultType={type}
          onCancel={onClose}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function CategoryForm({ editing, category, parent, defaultType, onCancel, onSaved }) {
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
      type: category?.type ?? parent?.type ?? defaultType,
    },
  });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        const changes = dirtyValues(dirtyFields, values);
        delete changes.type;
        await updateCategory(category.id, changes);
        toast.success(`La categoría "${values.name.trim()}" se actualizó.`);
      } else {
        await createCategory({
          name: values.name,
          description: values.description || undefined,
          ...(parent ? { parentId: parent.id } : { type: values.type }),
        });
        toast.success(`${parent ? 'Subcategoría' : 'Categoría'} "${values.name.trim()}" creada.`);
      }
      onSaved();
    } catch (error) {
      // 409 (nombre repetido) se muestra en el campo nombre.
      if (error.status === 409) {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      if (!applyServerErrors(error, setError, ['name', 'description', 'type'])) {
        toast.error(errorMessage(error), { title: 'No se pudo guardar la categoría' });
      }
    }
  };

  return (
    <form className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {editing && category.isSystem && (
        <Alert tone="info">Es una categoría base: puedes renombrarla o desactivarla, pero no eliminarla.</Alert>
      )}
      <Input
        label="Nombre"
        required
        maxLength={80}
        error={errors.name?.message}
        {...register('name', {
          validate: (value) => value.trim().length >= 2 || 'El nombre debe tener al menos 2 caracteres',
        })}
      />
      {!parent && (
        <Select
          label="Tipo"
          options={TYPES}
          disabled={editing}
          hint={editing ? 'El tipo no cambia después de crearla.' : undefined}
          {...register('type')}
        />
      )}
      <Textarea
        label="Descripción"
        rows={2}
        placeholder="Opcional: qué se registra en esta categoría"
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
