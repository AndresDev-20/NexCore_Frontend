import { AtSign, CheckCircle2, Globe, MapPin, Phone } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createVendor, updateVendor } from '../../../api/finance.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useToast } from '../../../hooks/useToast';
import { COUNTRIES } from '../../../utils/countries';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors } from '../../../utils/forms';
import { nitCheckDigit } from '../../../utils/nit';
import { TAX_ID_TYPES } from '../../clients/client-labels';
import { VENDOR_STATUSES, categoryOptions } from '../finance-labels';

const FIELDS = [
  'name', 'tradeName', 'taxIdType', 'taxId', 'taxIdDv', 'countryCode', 'city', 'email', 'phone', 'website',
  'defaultCategoryId', 'status', 'notes',
];

/**
 * Crear o editar un proveedor.
 * state: { mode: 'create' } | { mode: 'edit', vendor }
 * expenseCategories: categorías de gasto activas (de /lookups/finance).
 */
export function VendorFormModal({ state, expenseCategories, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar proveedor' : 'Nuevo proveedor'}
      description={editing ? undefined : 'A quién le paga Nexoon: hosting, licencias, freelancers, servicios.'}
    >
      {state && (
        <VendorForm key={state.vendor?.id ?? 'new'} vendor={state.vendor} expenseCategories={expenseCategories} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

/** "hostinger.com" → "https://hostinger.com" (la API exige la URL completa). */
function withProtocol(url) {
  const value = url.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function VendorForm({ vendor, expenseCategories, onCancel, onSaved }) {
  const toast = useToast();
  const editing = Boolean(vendor);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      name: vendor?.name ?? '',
      tradeName: vendor?.tradeName ?? '',
      taxIdType: vendor?.taxIdType ?? '',
      taxId: vendor?.taxId ?? '',
      taxIdDv: vendor?.taxIdDv ?? '',
      countryCode: vendor?.countryCode ?? 'CO',
      city: vendor?.city ?? '',
      email: vendor?.email ?? '',
      phone: vendor?.phone ?? '',
      website: vendor?.website ?? '',
      defaultCategoryId: vendor?.defaultCategory?.id ?? '',
      status: vendor?.status ?? 'active',
      notes: vendor?.notes ?? '',
    },
  });

  const [taxIdType, taxId, taxIdDv] = useWatch({ control, name: ['taxIdType', 'taxId', 'taxIdDv'] });
  const expectedDv = useMemo(() => (taxIdType === 'NIT' && taxId ? nitCheckDigit(taxId) : null), [taxIdType, taxId]);

  // Al dejar de ser NIT, el dígito de verificación no aplica.
  useEffect(() => {
    if (taxIdType !== 'NIT' && taxIdDv) setValue('taxIdDv', '', { shouldDirty: true });
  }, [taxIdType, taxIdDv, setValue]);

  // La categoría actual puede estar inactiva: se conserva en la lista para no perderla.
  const categories = categoryOptions(expenseCategories);
  if (vendor?.defaultCategory && !categories.some((c) => c.value === vendor.defaultCategory.id)) {
    categories.push({ value: vendor.defaultCategory.id, label: `${vendor.defaultCategory.name} (inactiva)` });
  }

  const onSubmit = async (values) => {
    try {
      const payload = Object.fromEntries(FIELDS.map((field) => [field, values[field]]));
      payload.website = withProtocol(values.website);
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((field) => dirtyFields[field]).map((field) => [field, payload[field]]));
        await updateVendor(vendor.id, changes);
        toast.success(`"${values.name.trim()}" se actualizó.`);
      } else {
        const created = await createVendor(payload);
        toast.success(`"${created.name}" se registró como proveedor.`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el proveedor' });
    }
  };

  const requiredTrim = (min, max, label) => (value) => {
    const length = value.trim().length;
    return (length >= min && length <= max) || `${label} debe tener entre ${min} y ${max} caracteres`;
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="finance-form__section">
        <h4 className="finance-form__title">Identificación</h4>
        <div className="finance-form__grid">
          <Input
            label="Razón social o nombre"
            required
            data-autofocus
            placeholder="Hostinger International Ltd."
            error={errors.name?.message}
            {...register('name', { validate: requiredTrim(2, 180, 'El nombre') })}
          />
          <Input
            label="Nombre comercial"
            placeholder="Hostinger"
            error={errors.tradeName?.message}
            {...register('tradeName', { maxLength: { value: 120, message: 'Máximo 120 caracteres' } })}
          />
          <Select
            label="Tipo de identificación"
            options={[{ value: '', label: 'Sin identificación' }, ...TAX_ID_TYPES]}
            error={errors.taxIdType?.message}
            {...register('taxIdType', {
              validate: (value) => Boolean(value) || !getValues('taxId').trim() || 'Elige el tipo de identificación',
            })}
          />
          <div className="finance-form__tax-id">
            <Input
              label="Número"
              inputMode={['NIT', 'CC'].includes(taxIdType) ? 'numeric' : undefined}
              placeholder={taxIdType === 'NIT' ? '900123456' : ''}
              disabled={!taxIdType}
              hint={!taxIdType ? 'Primero elige el tipo' : undefined}
              error={errors.taxId?.message}
              {...register('taxId', {
                validate: (value) => {
                  const clean = value.replace(/[\s.]/g, '');
                  if (!getValues('taxIdType')) return true;
                  if (!clean) return 'Escribe el número';
                  return /^[0-9A-Za-z-]{3,40}$/.test(clean) || 'Solo números, letras y guiones (3 a 40)';
                },
              })}
            />
            {taxIdType === 'NIT' && (
              <Input
                label="DV"
                inputMode="numeric"
                maxLength={1}
                className="finance-form__dv"
                error={errors.taxIdDv?.message}
                {...register('taxIdDv', {
                  validate: (value) => (getValues('taxIdType') !== 'NIT' ? true : /^\d$/.test(value) || 'Falta el DV'),
                })}
              />
            )}
          </div>
          {expectedDv !== null && (
            <p className={`finance-form__hint finance-form__full${String(taxIdDv) === expectedDv ? ' finance-form__hint--ok' : ''}`}>
              {String(taxIdDv) === expectedDv ? (
                <>
                  <CheckCircle2 aria-hidden="true" /> Dígito de verificación correcto
                </>
              ) : (
                <>
                  Para este NIT el dígito de verificación es <strong>{expectedDv}</strong>
                  <button
                    type="button"
                    className="finance-form__hint-action"
                    onClick={() => setValue('taxIdDv', expectedDv, { shouldDirty: true, shouldValidate: true })}
                  >
                    Usar {expectedDv}
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </section>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Ubicación y contacto</h4>
        <div className="finance-form__grid">
          <Select label="País" options={COUNTRIES} error={errors.countryCode?.message} {...register('countryCode')} />
          <Input label="Ciudad" icon={MapPin} error={errors.city?.message} {...register('city')} />
          <Input label="Correo" type="email" icon={AtSign} error={errors.email?.message} {...register('email')} />
          <Input label="Teléfono" type="tel" icon={Phone} error={errors.phone?.message} {...register('phone')} />
          <Input
            label="Sitio web"
            icon={Globe}
            placeholder="hostinger.com"
            className="finance-form__full"
            hint="Si no escribes https:// se agrega automáticamente."
            error={errors.website?.message}
            {...register('website')}
          />
        </div>
      </section>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Finanzas</h4>
        <div className="finance-form__grid">
          <Select
            label="Categoría de gasto habitual"
            options={[{ value: '', label: 'Sin categoría habitual' }, ...categories]}
            hint="Se propondrá al registrar sus cuentas por pagar."
            error={errors.defaultCategoryId?.message}
            {...register('defaultCategoryId')}
          />
          <Select
            label="Estado"
            options={Object.entries(VENDOR_STATUSES).map(([value, { label }]) => ({ value, label }))}
            error={errors.status?.message}
            {...register('status')}
          />
          <Textarea
            label="Notas"
            rows={3}
            className="finance-form__full"
            error={errors.notes?.message}
            {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })}
          />
        </div>
      </section>

      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Registrar proveedor'}
        </Button>
      </div>
    </form>
  );
}
