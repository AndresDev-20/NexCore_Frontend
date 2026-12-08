import { AtSign, Building2, CheckCircle2, Globe, Lock, MapPin, Phone } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { getCompany, updateCompany } from '../../../api/company.api';
import { Alert } from '../../../components/Alert/Alert';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { SaveBar } from '../../../components/SaveBar/SaveBar';
import { useAsync } from '../../../hooks/useAsync';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { useUnsavedChangesPrompt } from '../../../hooks/useUnsavedChangesPrompt';
import { errorMessage } from '../../../utils/errors';
import { applyServerErrors, dirtyValues, toFormValues } from '../../../utils/forms';
import { COUNTRIES } from '../../../utils/countries';
import { nitCheckDigit } from '../../../utils/nit';
import { LoadError, LoadingCards } from '../components/LoadState';
import './SettingsLayout.css';

const FIELDS = [
  'name', 'legalName', 'taxIdType', 'taxId', 'taxIdDv', 'countryCode',
  'address', 'city', 'phone', 'email', 'website', 'timezone',
];

const TAX_ID_TYPES = [
  { value: '', label: 'Sin especificar' },
  { value: 'NIT', label: 'NIT' },
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'RUT', label: 'RUT' },
  { value: 'PASSPORT', label: 'Pasaporte' },
  { value: 'OTHER', label: 'Otro' },
];


const TIME_ZONES = Intl.supportedValuesOf('timeZone')
  .filter((zone) => zone === 'UTC' || /^(America|Europe)\//.test(zone))
  .map((zone) => ({ value: zone, label: zone.replace(/_/g, ' ') }));

/** Pestaña Empresa: identificación, contacto y datos fijos. */
export function CompanyPage() {
  const { data: company, error, loading, reload } = useAsync(getCompany);

  if (loading) return <LoadingCards count={2} />;
  if (error) return <LoadError error={error} onRetry={reload} />;
  return <CompanyForm company={company} />;
}

function CompanyForm({ company: initial }) {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('company.update');

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm({ defaultValues: toFormValues(initial, FIELDS) });

  const [taxIdType, taxId, taxIdDv] = useWatch({ control, name: ['taxIdType', 'taxId', 'taxIdDv'] });
  const expectedDv = useMemo(
    () => (taxIdType === 'NIT' ? nitCheckDigit(taxId) : null),
    [taxIdType, taxId]
  );

  const prompt = useUnsavedChangesPrompt(isDirty && !isSubmitting);

  // Si cambia de NIT a otro tipo, el dígito de verificación ya no aplica.
  useEffect(() => {
    if (taxIdType !== 'NIT' && taxIdDv) setValue('taxIdDv', '', { shouldDirty: true });
  }, [taxIdType, taxIdDv, setValue]);

  const onSubmit = async (values) => {
    try {
      const saved = await updateCompany(dirtyValues(dirtyFields, values));
      reset(toFormValues(saved, FIELDS));
      toast.success('Los datos de la empresa se actualizaron.', { title: 'Cambios guardados' });
    } catch (submitError) {
      if (!applyServerErrors(submitError, setError, FIELDS)) {
        toast.error(errorMessage(submitError), { title: 'No se pudieron guardar los cambios' });
      }
    }
  };

  const disabled = !canEdit || isSubmitting;

  return (
    <form id="company-form" className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {!canEdit && (
        <Alert tone="info" title="Solo lectura">
          Puedes consultar estos datos, pero modificarlos requiere el permiso de administrar la empresa.
        </Alert>
      )}

      <Card title="Identificación" subtitle="Cómo aparece la empresa en documentos y reportes.">
        <div className="settings-form__grid">
          <Input
            label="Nombre comercial"
            icon={Building2}
            required
            disabled={disabled}
            error={errors.name?.message}
            {...register('name', {
              validate: (value) => value.trim().length >= 2 || 'El nombre debe tener al menos 2 caracteres',
            })}
          />
          <Input
            label="Razón social"
            placeholder="Nexoon S.A.S."
            disabled={disabled}
            error={errors.legalName?.message}
            {...register('legalName')}
          />
          <Select
            label="Tipo de identificación"
            options={TAX_ID_TYPES}
            disabled={disabled}
            error={errors.taxIdType?.message}
            {...register('taxIdType')}
          />
          <Input
            label="Número de identificación"
            inputMode="numeric"
            placeholder={taxIdType === 'NIT' ? '900123456' : ''}
            disabled={disabled || !taxIdType}
            hint={!taxIdType ? 'Primero elige el tipo de identificación' : undefined}
            error={errors.taxId?.message}
            {...register('taxId')}
          />

          {taxIdType === 'NIT' && (
            <div>
              <Input
                label="Dígito de verificación"
                inputMode="numeric"
                maxLength={1}
                disabled={disabled}
                error={errors.taxIdDv?.message}
                {...register('taxIdDv')}
              />
              {expectedDv !== null && (
                String(taxIdDv) === expectedDv ? (
                  <p className="settings-form__dv-hint settings-form__dv-hint--ok">
                    <CheckCircle2 size={14} aria-hidden="true" /> Dígito correcto para este NIT
                  </p>
                ) : (
                  <p className="settings-form__dv-hint">
                    Para este NIT el dígito es <strong>{expectedDv}</strong>
                    {!disabled && (
                      <button
                        type="button"
                        className="settings-form__dv-apply"
                        onClick={() =>
                          setValue('taxIdDv', expectedDv, { shouldDirty: true, shouldValidate: true })
                        }
                      >
                        Usar {expectedDv}
                      </button>
                    )}
                  </p>
                )
              )}
            </div>
          )}

          <Select
            label="País"
            options={COUNTRIES}
            disabled={disabled}
            error={errors.countryCode?.message}
            {...register('countryCode')}
          />
          <Select
            label="Zona horaria"
            options={TIME_ZONES}
            disabled={disabled}
            hint="Define qué es “hoy” para fechas de vencimiento y tasas de cambio."
            error={errors.timezone?.message}
            {...register('timezone')}
          />
        </div>
      </Card>

      <Card title="Contacto">
        <div className="settings-form__grid">
          <Input
            label="Dirección"
            icon={MapPin}
            className="settings-form__full"
            disabled={disabled}
            error={errors.address?.message}
            {...register('address')}
          />
          <Input label="Ciudad" disabled={disabled} error={errors.city?.message} {...register('city')} />
          <Input
            label="Teléfono"
            icon={Phone}
            inputMode="tel"
            placeholder="+57 300 000 0000"
            disabled={disabled}
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Input
            label="Correo"
            type="email"
            icon={AtSign}
            disabled={disabled}
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Sitio web"
            icon={Globe}
            placeholder="https://nexoon.co"
            disabled={disabled}
            error={errors.website?.message}
            {...register('website')}
          />
        </div>
      </Card>

      <Card title="Datos fijos" subtitle="No se pueden modificar desde la aplicación.">
        <div className="settings-form__readonly">
          <Fact label="Identificador" value={initial.slug} />
          <Fact
            label="Moneda base"
            value={initial.baseCurrency}
            title="Cambiarla alteraría todos los cálculos financieros históricos"
          />
          <Fact label="Estado" value={initial.status === 'active' ? 'Activa' : 'Suspendida'} />
        </div>
      </Card>

      <SaveBar
        visible={canEdit && isDirty}
        saving={isSubmitting}
        form="company-form"
        onDiscard={() => reset()}
      />
      {prompt}
    </form>
  );
}

function Fact({ label, value, title }) {
  return (
    <div className="settings-form__fact" title={title}>
      <span className="settings-form__fact-label">
        <Lock aria-hidden="true" /> {label}
      </span>
      <span className="settings-form__fact-value">{value}</span>
    </div>
  );
}
