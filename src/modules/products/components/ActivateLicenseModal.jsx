import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { activateLicense, getLicenseLookups } from '../../../api/licenses.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { PaidLicenseFields } from './PaidLicenseFields';

const FIELDS = ['tenantId', 'clientId', 'planCode', 'trialEndsOn', 'priceId', 'startDate', 'contractId'];
const MODES = [
  { value: 'trial', label: 'Prueba' },
  { value: 'paid', label: 'Paga' },
];

/**
 * Activar una licencia (licenses.manage), en tres pasos dentro del mismo
 * formulario: dónde (producto, instalación y cuenta), de quién (cliente) y
 * qué plan (prueba o paga). defaults: { productId?, clientId? }
 */
export function ActivateLicenseModal({ open, defaults, onClose, onActivated }) {
  const [state, setState] = useState({ lookups: null, error: null });

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    getLicenseLookups()
      .then((lookups) => active && setState({ lookups, error: null }))
      .catch((error) => active && setState({ lookups: null, error: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [open]);

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Activar licencia" description="Una prueba o un plan pago para un cliente en una instalación de un producto.">
      {open && state.error && <Alert tone="danger">{state.error}</Alert>}
      {open && !state.error && !state.lookups && <Skeleton height="260px" radius="10px" />}
      {open && state.lookups && <ActivateForm lookups={state.lookups} defaults={defaults ?? {}} onCancel={onClose} onActivated={onActivated} />}
    </Modal>
  );
}

function ActivateForm({ lookups, defaults, onCancel, onActivated }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const [formError, setFormError] = useState(null);
  const initialProduct = lookups.products.find((p) => p.id === defaults.productId);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      productId: initialProduct?.id ?? '',
      installationId: '',
      tenantId: '',
      clientId: defaults.clientId ?? '',
      mode: 'trial',
      planCode: initialProduct?.plans[0]?.code ?? '',
      trialEndsOn: initialProduct?.trialDays ? addDays(today, initialProduct.trialDays) : '',
      priceId: '',
      startDate: today,
      contractMode: 'new',
      contractId: '',
      notes: '',
    },
  });
  const [productId, installationId, tenantId, clientIdValue, mode, priceId, contractMode] = useWatch({
    control,
    name: ['productId', 'installationId', 'tenantId', 'clientId', 'mode', 'priceId', 'contractMode'],
  });

  const product = lookups.products.find((p) => p.id === productId);
  const noPlans = Boolean(product) && product.plans.length === 0;
  const installations = lookups.installations.filter((i) => i.productId === productId);
  const installation = installations.find((i) => i.id === installationId);
  const freeTenants = (installation?.tenants ?? []).filter((t) => !t.hasOpenLicense);
  const busyTenants = (installation?.tenants ?? []).length - freeTenants.length;
  const tenant = installation?.tenants.find((t) => t.id === tenantId);
  const clientId = tenant?.clientId ?? clientIdValue;
  const contracts = lookups.contracts.filter((c) => c.clientId === clientId);
  const selectedPrice = product?.prices.find((p) => p.id === priceId);

  // Al elegir producto o instalación se reinicia lo que depende de ellos.
  const onProduct = (event) => {
    setValue('productId', event.target.value, { shouldValidate: true });
    setValue('installationId', '');
    setValue('tenantId', '');
    setValue('priceId', '');
    const next = lookups.products.find((p) => p.id === event.target.value);
    setValue('planCode', next?.plans[0]?.code ?? '');
    setValue('trialEndsOn', next?.trialDays ? addDays(today, next.trialDays) : '');
  };
  const onInstallation = (event) => {
    setValue('installationId', event.target.value, { shouldValidate: true });
    setValue('tenantId', '');
    clearErrors('tenantId');
  };

  // Una sola cuenta libre (siempre en las de un cliente): se elige sola. Va en
  // un efecto para que su opción ya exista en la lista cuando se asigna.
  // Si el producto tiene una sola instalación activa, se elige sola (igual que la cuenta).
  const onlyInstallation = installations.length === 1 ? installations[0].id : null;
  useEffect(() => {
    if (onlyInstallation && getValues('installationId') !== onlyInstallation) setValue('installationId', onlyInstallation, { shouldValidate: true });
  }, [onlyInstallation, getValues, setValue]);

  const onlyFreeTenant = freeTenants.length === 1 ? freeTenants[0].id : null;
  useEffect(() => {
    if (onlyFreeTenant && getValues('tenantId') !== onlyFreeTenant) setValue('tenantId', onlyFreeTenant, { shouldValidate: true });
  }, [onlyFreeTenant, getValues, setValue]);

  const onSubmit = async (values) => {
    setFormError(null);
    const body = { tenantId: values.tenantId, mode: values.mode };
    if (!tenant?.clientId) body.clientId = values.clientId;
    if (values.mode === 'trial') {
      body.planCode = values.planCode;
      if (values.trialEndsOn) body.trialEndsOn = values.trialEndsOn;
    } else {
      body.priceId = values.priceId;
      body.startDate = values.startDate;
      if (values.contractMode === 'existing') body.contractId = values.contractId;
    }
    if (values.notes.trim()) body.notes = values.notes.trim();
    try {
      const license = await activateLicense(body);
      toast.success(
        license.isTrial ? `Prueba activada hasta el ${formatDateOnly(license.trialEndsOn)}.` : `Licencia activa. Contrato ${license.contract?.code} con su cobro recurrente.`,
        { title: `${license.product.name} · ${license.client.name}` }
      );
      onActivated(license);
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      setFormError(errorMessage(error));
    }
  };

  if (lookups.products.length === 0) {
    return <Alert tone="info">No hay productos activos. Crea uno y súbele su manifiesto en la pestaña Productos.</Alert>;
  }

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {formError && <Alert tone="danger">{formError}</Alert>}

      <section className="prd-form__section">
        <h4 className="prd-form__title">1 · Dónde</h4>
        <div className="prd-form__grid prd-form__grid--three">
          <Select
            label="Producto"
            required
            placeholder="Elige el producto"
            options={lookups.products.map((p) => ({ value: p.id, label: p.name }))}
            error={errors.productId?.message}
            {...register('productId', { required: 'Elige el producto' })}
            onChange={onProduct}
          />
          <Select
            label="Instalación"
            required
            placeholder={productId ? (installations.length ? 'Elige la instalación' : 'Sin instalaciones activas') : 'Primero el producto'}
            options={installations.map((i) => ({ value: i.id, label: i.name }))}
            disabled={!installations.length}
            error={errors.installationId?.message}
            {...register('installationId', { required: 'Elige la instalación' })}
            onChange={onInstallation}
          />
          <Select
            label="Cuenta (tenant)"
            required
            placeholder={installation ? (freeTenants.length ? 'Elige la cuenta' : 'Todas tienen licencia') : 'Primero la instalación'}
            options={freeTenants.map((t) => ({ value: t.id, label: t.clientName ? `${t.tenantRef} · ${t.clientName}` : t.tenantRef }))}
            disabled={!freeTenants.length}
            hint={busyTenants ? `${busyTenants} ${busyTenants === 1 ? 'cuenta ya tiene' : 'cuentas ya tienen'} licencia vigente.` : undefined}
            error={errors.tenantId?.message}
            {...register('tenantId', { required: 'Elige la cuenta' })}
          />
        </div>
        {product && !product.plans.length && <p className="prd-muted prd-muted--warning">Este producto aún no tiene manifiesto: súbelo para poder activar licencias.</p>}
        {installation?.tenancy === 'multi' && installation.tenants.length === 0 && (
          <p className="prd-muted">Las cuentas de una instalación de varios clientes aparecen cuando el producto envía su primer heartbeat.</p>
        )}
      </section>

      <section className="prd-form__section">
        <h4 className="prd-form__title">2 · Cliente</h4>
        {tenant?.clientId ? (
          <p className="prd-muted">
            La cuenta ya es de <strong>{tenant.clientName}</strong>.
          </p>
        ) : (
          <Select
            label="Cliente"
            required
            placeholder="Elige el cliente"
            options={lookups.clients.map((c) => ({ value: c.id, label: c.name }))}
            hint="La cuenta quedará asignada a este cliente."
            error={errors.clientId?.message}
            {...register('clientId', { validate: (v) => Boolean(tenant?.clientId || v) || 'Elige el cliente' })}
          />
        )}
      </section>

      <section className="prd-form__section">
        <h4 className="prd-form__title">3 · Plan</h4>
        <Segmented label="Tipo de licencia" options={MODES} value={mode} onChange={(value) => setValue('mode', value)} />
        {noPlans ? (
          <Alert tone="warning" title="El producto aún no tiene planes">
            {product.name} no tiene manifiesto: sus planes se definen al subirlo en la ficha del producto (o cuando una instalación lo envía al arrancar).
          </Alert>
        ) : mode === 'trial' ? (
          <div className="prd-form__grid">
            <Select
              label="Plan"
              required
              placeholder={product ? 'Elige el plan' : 'Primero el producto'}
              options={(product?.plans ?? []).map((p) => ({ value: p.code, label: p.name }))}
              error={errors.planCode?.message}
              {...register('planCode', { validate: (v, values) => values.mode !== 'trial' || Boolean(v) || 'Elige el plan' })}
            />
            <Input
              label="Prueba hasta"
              type="date"
              required
              min={today}
              hint={!product ? undefined : product.trialDays ? `El producto da ${product.trialDays} días de prueba.` : 'El producto no define días de prueba: indica la fecha.'}
              error={errors.trialEndsOn?.message}
              {...register('trialEndsOn', {
                validate: (v, values) => values.mode !== 'trial' || (v ? v >= today || 'No puede terminar antes de hoy' : 'Indica hasta cuándo va la prueba'),
              })}
            />
          </div>
        ) : (
          <PaidLicenseFields register={register} errors={errors} product={product} contracts={contracts} contractMode={contractMode} selectedPrice={selectedPrice} />
        )}
      </section>

      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={noPlans}>
          {mode === 'trial' ? 'Activar prueba' : 'Activar licencia paga'}
        </Button>
      </div>
    </form>
  );
}
