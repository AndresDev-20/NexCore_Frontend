import { useForm } from 'react-hook-form';
import { createProduct, updateProduct } from '../../../api/products.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { PRODUCT_CODE_PATTERN } from '../product-labels';

const FIELDS = ['code', 'name', 'description', 'projectId'];

/**
 * Crear o editar un producto (products.manage).
 * state: { mode: 'create' } | { mode: 'edit', product }
 * lookups: { projects } (puede ser null: entonces no se ofrece el proyecto).
 */
export function ProductFormModal({ state, lookups, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Editar ${state.product.name}` : 'Nuevo producto'}
      description={editing ? undefined : 'Un sistema de Nexoon que se licencia a los clientes (NexPOS, NexCita…).'}
    >
      {state && <ProductForm key={state.product?.id ?? 'new'} product={state.product} lookups={lookups} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function ProductForm({ product, lookups, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(product);
  // El código es el productCode de sus manifiestos e instalaciones: no cambia después del primero.
  const codeLocked = editing && Boolean(product.currentManifest);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      code: product?.code ?? '',
      name: product?.name ?? '',
      description: product?.description ?? '',
      projectId: product?.project?.id ?? '',
    },
  });

  const projects = (lookups?.projects ?? []).filter((p) => !p.isArchived || p.id === product?.project?.id).map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }));
  if (product?.project && !projects.some((p) => p.value === product.project.id)) projects.push({ value: product.project.id, label: `${product.project.code} · ${product.project.name}` });

  const onSubmit = async (values) => {
    const payload = {
      code: values.code.trim().toLowerCase(),
      name: values.name.trim(),
      description: values.description.trim() || null,
      projectId: values.projectId || null,
    };
    try {
      let saved;
      if (editing) {
        const changed = FIELDS.filter((f) => dirtyFields[f] && !(f === 'code' && codeLocked));
        saved = await updateProduct(product.id, Object.fromEntries(changed.map((f) => [f, payload[f]])));
        toast.success(`"${saved.name}" se actualizó.`);
      } else {
        saved = await createProduct(Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== null)));
        toast.success(`"${saved.name}" quedó en el catálogo. Ahora sube su manifiesto.`);
      }
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field === 'code') {
        setError('code', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el producto' });
    }
  };

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="prd-form__grid">
        <Input
          label="Nombre"
          required
          data-autofocus
          placeholder="NexPOS"
          error={errors.name?.message}
          {...register('name', { validate: (v) => (v.trim().length >= 2 && v.trim().length <= 120) || 'Entre 2 y 120 caracteres' })}
        />
        <Input
          label="Código"
          required
          placeholder="nexpos"
          disabled={codeLocked}
          hint={codeLocked ? 'Fijo: ya tiene manifiestos (es el productCode de sus instalaciones).' : 'En minúsculas: es el productCode de su manifiesto.'}
          error={errors.code?.message}
          {...register('code', {
            validate: (v) => codeLocked || PRODUCT_CODE_PATTERN.test(v.trim().toLowerCase()) || 'Minúsculas, números, - o _; empieza por letra (2 a 40 caracteres)',
          })}
        />
        {lookups && (
          <Select
            label="Proyecto que lo desarrolla"
            className="prd-form__full"
            options={[{ value: '', label: 'Ninguno' }, ...projects]}
            hint="Opcional: el proyecto de la empresa donde se lleva su desarrollo."
            error={errors.projectId?.message}
            {...register('projectId')}
          />
        )}
      </div>
      <Textarea label="Descripción" rows={3} placeholder="Punto de venta para comercios y restaurantes" error={errors.description?.message} {...register('description', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
    </form>
  );
}
