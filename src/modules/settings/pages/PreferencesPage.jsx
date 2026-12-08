import { useForm, useWatch } from 'react-hook-form';
import { getCompanySettings, updateCompanySettings } from '../../../api/company.api';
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
import { LoadError, LoadingCards } from '../components/LoadState';
import './SettingsLayout.css';

const FIELDS = [
  'defaultPaymentTermsDays',
  'fiscalYearStartMonth',
  'projectCodePrefix',
  'contractCodePrefix',
  'receivableCodePrefix',
  'payableCodePrefix',
  'licenseGraceDays',
];

const monthName = new Intl.DateTimeFormat('es-CO', { month: 'long', timeZone: 'UTC' });
const MONTHS = Array.from({ length: 12 }, (_, index) => {
  const name = monthName.format(new Date(Date.UTC(2026, index, 1)));
  return { value: String(index + 1), label: name.charAt(0).toUpperCase() + name.slice(1) };
});

const PREFIXES = [
  { field: 'projectCodePrefix', label: 'Proyectos' },
  { field: 'contractCodePrefix', label: 'Contratos' },
  { field: 'receivableCodePrefix', label: 'Cuentas por cobrar' },
  { field: 'payableCodePrefix', label: 'Cuentas por pagar' },
];

const PREFIX_PATTERN = /^[A-Za-z0-9]{1,8}-?$/;

/** Pestaña Preferencias: plazos, año fiscal, prefijos de códigos y gracia de las licencias. */
export function PreferencesPage() {
  const { data, error, loading, reload } = useAsync(getCompanySettings);

  if (loading) return <LoadingCards count={2} />;
  if (error) return <LoadError error={error} onRetry={reload} />;
  return <PreferencesForm settings={data} />;
}

function toValues(settings) {
  const values = toFormValues(settings, FIELDS);
  values.fiscalYearStartMonth = String(values.fiscalYearStartMonth);
  return values;
}

function PreferencesForm({ settings }) {
  const { can } = useAuth();
  const toast = useToast();
  const canEdit = can('company.update');

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, dirtyFields, isDirty, isSubmitting },
  } = useForm({ defaultValues: toValues(settings) });

  const prefixes = useWatch({ control, name: PREFIXES.map((p) => p.field) });
  const prompt = useUnsavedChangesPrompt(isDirty && !isSubmitting);

  const onSubmit = async (values) => {
    try {
      const changes = dirtyValues(dirtyFields, values);
      if ('defaultPaymentTermsDays' in changes) changes.defaultPaymentTermsDays = Number(changes.defaultPaymentTermsDays);
      if ('fiscalYearStartMonth' in changes) changes.fiscalYearStartMonth = Number(changes.fiscalYearStartMonth);
      if ('licenseGraceDays' in changes) changes.licenseGraceDays = Number(changes.licenseGraceDays);

      const saved = await updateCompanySettings(changes);
      reset(toValues(saved));
      toast.success('Las preferencias se actualizaron.', { title: 'Cambios guardados' });
    } catch (submitError) {
      if (!applyServerErrors(submitError, setError, FIELDS)) {
        toast.error(errorMessage(submitError), { title: 'No se pudieron guardar los cambios' });
      }
    }
  };

  const disabled = !canEdit || isSubmitting;

  return (
    <form id="preferences-form" className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {!canEdit && (
        <Alert tone="info" title="Solo lectura">
          Modificar las preferencias requiere el permiso de administrar la empresa.
        </Alert>
      )}

      <Card title="Cobros y año fiscal">
        <div className="settings-form__grid">
          <Input
            label="Plazo de pago por defecto"
            type="number"
            min={0}
            max={365}
            suffix="días"
            hint="Se propone al crear cuentas por cobrar y por pagar."
            disabled={disabled}
            error={errors.defaultPaymentTermsDays?.message}
            {...register('defaultPaymentTermsDays', {
              validate: (value) =>
                (/^\d+$/.test(String(value)) && Number(value) <= 365) || 'Debe ser un número entre 0 y 365',
            })}
          />
          <Select
            label="Inicio del año fiscal"
            options={MONTHS}
            hint="Se usará en reportes anuales."
            disabled={disabled}
            error={errors.fiscalYearStartMonth?.message}
            {...register('fiscalYearStartMonth')}
          />
        </div>
      </Card>

      <Card
        title="Prefijos de códigos"
        subtitle="Cada registro recibe un código consecutivo con este prefijo."
      >
        <div className="settings-form__grid">
          {PREFIXES.map(({ field, label }, index) => {
            const value = prefixes[index] ?? '';
            const valid = PREFIX_PATTERN.test(value);
            return (
              <div key={field}>
                <Input
                  label={label}
                  maxLength={9}
                  autoCapitalize="characters"
                  disabled={disabled}
                  error={errors[field]?.message}
                  {...register(field, {
                    validate: (v) =>
                      PREFIX_PATTERN.test(v) || 'De 1 a 8 letras o números y un guion final opcional',
                    setValueAs: (v) => String(v).toUpperCase(),
                  })}
                />
                {valid && (
                  <span className="settings-form__example" aria-label={`Ejemplo de código: ${value.toUpperCase()}0001`}>
                    {value.toUpperCase()}0001
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <Card title="Licencias de productos" subtitle="Qué pasa cuando el cobro de una licencia paga se vence.">
        <div className="settings-form__grid">
          <Input
            label="Días de gracia"
            type="number"
            min={0}
            max={90}
            suffix="días"
            hint="Desde el vencimiento del cobro, la licencia queda en «Pago vencido» y sigue funcionando; al terminar la gracia se suspende. 0 = se suspende al día siguiente del vencimiento."
            disabled={disabled}
            error={errors.licenseGraceDays?.message}
            {...register('licenseGraceDays', {
              validate: (value) => (/^\d+$/.test(String(value)) && Number(value) <= 90) || 'Debe ser un número entre 0 y 90',
            })}
          />
        </div>
      </Card>

      <SaveBar
        visible={canEdit && isDirty}
        saving={isSubmitting}
        form="preferences-form"
        onDiscard={() => reset()}
      />
      {prompt}
    </form>
  );
}
