import { useForm, useWatch } from 'react-hook-form';
import { changeLicensePlan, subscribeLicense } from '../../../api/licenses.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { PLAN_LABELS, priceText } from '../product-labels';
import { PaidLicenseFields } from './PaidLicenseFields';

/**
 * Cambiar el plan (paga: otro precio; de prueba: otro plan) o suscribir una
 * prueba a un plan pago (mode: 'change' | 'subscribe').
 * product: el de /lookups/licenses (plans y prices activos) · contracts: los del cliente.
 */
export function ChangePlanModal({ license, mode, product, contracts, onClose, onDone }) {
  const title = mode === 'subscribe' ? 'Suscribir a un plan pago' : 'Cambiar de plan';
  return (
    <Modal open={Boolean(mode)} onClose={onClose} size="lg" title={title} description={`${license.product.name} · ${license.client.name}`}>
      {mode && !product && (
        <Alert tone="warning" title="El producto no está disponible">
          Está retirado o no se pudo cargar: no admite cambios de plan.
        </Alert>
      )}
      {mode && product && <PlanForm key={mode} license={license} mode={mode} product={product} contracts={contracts} onCancel={onClose} onDone={onDone} />}
    </Modal>
  );
}

function PlanForm({ license, mode, product, contracts, onCancel, onDone }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const trialChange = mode === 'change' && license.isTrial;
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { priceId: '', planCode: '', startDate: today, contractMode: 'new', contractId: '' } });
  const [priceId, contractMode] = useWatch({ control, name: ['priceId', 'contractMode'] });
  const selectedPrice = product.prices.find((p) => p.id === priceId);
  const planName = (code) => product.plans.find((p) => p.code === code)?.name ?? PLAN_LABELS[code];

  // ¿Desde cuándo se cobra el precio nuevo? Si el servicio aún no cobró nada, desde su inicio.
  const service = license.recurringService;
  const notBilledYet = service && service.nextBillingDate === service.startDate;
  const billingFrom = notBilledYet ? service.startDate : service?.nextBillingDate;

  const onSubmit = async (values) => {
    try {
      let saved;
      if (mode === 'subscribe') {
        saved = await subscribeLicense(license.id, {
          priceId: values.priceId,
          startDate: values.startDate,
          ...(values.contractMode === 'existing' ? { contractId: values.contractId } : {}),
        });
        toast.success(`Suscrita al plan ${planName(saved.planCode)}. Contrato ${saved.contract?.code}.`);
      } else {
        saved = await changeLicensePlan(license.id, trialChange ? { planCode: values.planCode } : { priceId: values.priceId });
        toast.success(`Ahora tiene el plan ${planName(saved.planCode)}.`);
      }
      onDone(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, ['priceId', 'planCode', 'startDate', 'contractId'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo cambiar el plan' });
    }
  };

  return (
    <form className="prd-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {mode === 'subscribe' && (
        <>
          <Alert tone="info" title="Deja de ser una prueba">
            Se crea su cobro recurrente con el precio elegido (en un contrato nuevo o en uno existente del cliente) y la licencia queda activa.
          </Alert>
          <PaidLicenseFields register={register} errors={errors} product={product} contracts={contracts} contractMode={contractMode} selectedPrice={selectedPrice} />
        </>
      )}

      {trialChange && (
        <Select
          label="Plan de la prueba"
          required
          placeholder="Elige el plan"
          options={product.plans.filter((p) => p.code !== license.planCode).map((p) => ({ value: p.code, label: p.name }))}
          hint="Sigue siendo una prueba, con la misma fecha de fin."
          error={errors.planCode?.message}
          {...register('planCode', { required: 'Elige el plan' })}
        />
      )}

      {mode === 'change' && !license.isTrial && (
        <>
          <Select
            label="Precio nuevo"
            required
            placeholder="Elige el plan y su precio"
            options={product.prices.filter((p) => p.id !== license.price?.id).map((p) => ({ value: p.id, label: `${planName(p.planCode)} · ${priceText(p)}` }))}
            hint={`Ahora: plan ${planName(license.planCode)}, ${priceText(license.price) ?? 'sin precio'}.`}
            error={errors.priceId?.message}
            {...register('priceId', { required: 'Elige el precio' })}
          />
          <Alert tone="info" title="Cuándo rige">
            El plan nuevo rige de inmediato en el producto.{' '}
            {notBilledYet
              ? `Como aún no se ha cobrado ningún período, el servicio recurrente se actualiza desde su inicio (${formatDateOnly(billingFrom)}).`
              : billingFrom
                ? `Ya se cobraron períodos anteriores: el precio nuevo se cobra desde el próximo período sin cobrar, que empieza el ${formatDateOnly(billingFrom)} (sin cobrar dos veces ni prorratear).`
                : 'El servicio recurrente ya terminó: no hay períodos por cobrar.'}
          </Alert>
        </>
      )}

      <div className="prd-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Volver
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {mode === 'subscribe' ? 'Suscribir' : 'Cambiar plan'}
        </Button>
      </div>
    </form>
  );
}
