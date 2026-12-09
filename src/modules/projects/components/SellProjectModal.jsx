import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, Gift, HandCoins, Repeat, Sparkles, Tag, Trash2, UserRound } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createProjectSale } from '../../../api/project-sales.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { Terminal } from '../../../components/Terminal/Terminal';
import { timeLines } from '../../../components/Terminal/terminal-timing';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly, formatMoney } from '../../../utils/format';
import { parseMoneyInput } from '../../../utils/money-input';
import { SERVICE_CYCLES } from '../../contracts/contract-labels';
import { categoryOptions } from '../../finance/finance-labels';
import { useFinanceLookups } from '../../finance/hooks/useFinanceLookups';
import { addMonthsDate, buildPlan, discountOf, minus, sumPlan } from '../sale-plan';
import './SellProject.css';

/** '2500000.00' → '2500000' para el campo (sin convertir a número). */
const plainAmount = (value) => (value.endsWith('.00') ? value.slice(0, -3) : value);

const STEPS = [
  { key: 'deal', label: 'Cliente y precio', icon: UserRound },
  { key: 'plan', label: 'Plan de pagos', icon: CalendarClock },
  { key: 'recurring', label: 'Mensualidad', icon: Repeat },
  { key: 'review', label: 'Confirmar', icon: CheckCircle2 },
];

/**
 * Vender un proyecto a un cliente (Fase 32): precio de lista frente al
 * acordado (descuento o regalo), fechas, plan de pagos (anticipo + cuotas
 * editables que deben sumar el precio acordado) y, si se quiere, el contrato
 * de mensualidad (hosting, nube y mantenimiento). El servidor valida todo.
 */
export function SellProjectModal({ project, open, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={`Vender ${project?.name ?? 'proyecto'}`} description="El precio del proyecto no cambia: lo que acuerdes aquí es solo para este cliente.">
      {open && project && <SellProjectWizard project={project} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function SellProjectWizard({ project, onCancel, onSaved }) {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const { lookups } = useFinanceLookups();
  const today = todayIn(me.company?.timezone);
  const canContracts = can('contracts.create');

  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [saving, setSaving] = useState(false);
  // Fase 32 (32.4): al registrar, la terminal de andres.dev «despliega» la venta.
  const [deployed, setDeployed] = useState(null);

  const listPrice = project.developmentPrice ?? null;
  const [deal, setDeal] = useState({
    clientId: '',
    saleDate: today,
    currencyCode: project.currencyCode ?? '',
    price: listPrice ? plainAmount(listPrice) : '',
    gift: false,
    categoryId: '',
    startDate: '',
    estimatedDeliveryDate: '',
    notes: '',
  });
  // firstDate vacío = automática: el día de la venta, o un mes después si hay anticipo.
  const [planInput, setPlanInput] = useState({ advance: '', count: '1', firstDate: '' });
  // Plan editado a mano (null = el sugerido, que se recalcula solo).
  const [customPlan, setCustomPlan] = useState(null);
  const [recurring, setRecurring] = useState({ enabled: false, name: 'Hosting y mantenimiento', amount: '', billingCycle: 'monthly', startDate: addMonthsDate(today, 1) });

  const agreed = deal.gift ? '0.00' : parseMoneyInput(deal.price) || '';
  const currency = deal.currencyCode || lookups?.baseCurrency || 'COP';
  const discount = listPrice && project.currencyCode === currency && agreed ? discountOf(listPrice, agreed) : null;
  const clients = useMemo(() => (lookups?.clients ?? []).filter((c) => !c.isArchived), [lookups]);
  const client = clients.find((c) => c.id === deal.clientId);

  // Plan sugerido (anticipo + cuotas iguales); si se edita a mano, manda el editado.
  const advance = parseMoneyInput(planInput.advance) || '';
  const firstDate = planInput.firstDate || (advance && /[1-9]/.test(advance) ? addMonthsDate(deal.saleDate, 1) : deal.saleDate);
  const suggested = deal.gift ? [] : buildPlan({ total: agreed, advance, saleDate: deal.saleDate, count: planInput.count, firstDate });
  const plan = customPlan ?? suggested;
  const planEdited = customPlan !== null;

  const planTotal = sumPlan(plan.map((item) => ({ amount: parseMoneyInput(item.amount) })));
  const planGap = planTotal !== null && agreed ? minus(agreed, planTotal) : null;

  const set = (setter) => (field) => (event) => {
    const value = event?.target ? event.target.value : event;
    setter((s) => ({ ...s, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const setDealField = set(setDeal);
  const setPlanField = (field) => (event) => {
    setCustomPlan(null);
    set(setPlanInput)(field)(event);
  };
  const setRecurringField = set(setRecurring);

  const editItem = (index, field, value) => setCustomPlan((items) => (items ?? plan).map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  const removeItem = (index) => setCustomPlan((items) => (items ?? plan).filter((_, i) => i !== index));

  /* ------------------------------ validaciones ------------------------------ */
  const validate = (index) => {
    const e = {};
    if (index === 0) {
      if (!deal.clientId) e.clientId = 'Elige el cliente';
      if (!deal.saleDate) e.saleDate = 'Elige la fecha';
      else if (deal.saleDate > today) e.saleDate = 'No puede ser futura';
      if (!deal.gift) {
        if (!agreed || !/^\d+(\.\d{1,2})?$/.test(agreed) || !/[1-9]/.test(agreed)) e.price = 'Escribe el precio acordado (o márcalo como regalo)';
        if (!deal.categoryId) e.categoryId = 'Elige la categoría de ingreso';
      }
      if (deal.startDate && deal.estimatedDeliveryDate && deal.estimatedDeliveryDate < deal.startDate) e.estimatedDeliveryDate = 'No puede ser antes del inicio';
    }
    if (index === 1 && !deal.gift) {
      if (!plan.length) e.plan = 'Agrega al menos un pago';
      else if (planTotal === null) e.plan = 'Cada cuota debe tener un monto mayor que cero';
      else if (planGap !== '0.00') e.plan = planGap.startsWith('-') ? `Las cuotas pasan el precio acordado por ${formatMoney(planGap.slice(1), currency)}` : `Faltan ${formatMoney(planGap, currency)} por repartir en las cuotas`;
      else if (plan.some((item) => !item.dueDate || item.dueDate < deal.saleDate)) e.plan = 'Ninguna cuota puede vencer antes de la fecha de la venta';
    }
    if (index === 2 && recurring.enabled) {
      if (recurring.name.trim().length < 3) e.recName = 'Escribe qué se cobra';
      const amount = parseMoneyInput(recurring.amount);
      if (!amount || !/[1-9]/.test(amount)) e.recAmount = 'Escribe el valor';
      if (!recurring.startDate) e.recStart = 'Elige la fecha del primer cobro';
      if (deal.gift && !deal.categoryId) e.recCategory = 'Elige la categoría de ingreso de la mensualidad';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validate(step)) return;
    let target = step + 1;
    if (target === 1 && deal.gift) target = 2;
    setStep(target);
  };
  const back = () => setStep((s) => (s === 2 && deal.gift ? 0 : Math.max(0, s - 1)));

  const submit = async () => {
    for (const index of [0, 1, 2]) {
      if (!validate(index)) return setStep(index);
    }
    setSaving(true);
    setServerError(null);
    try {
      const sale = await createProjectSale({
        projectId: project.id,
        clientId: deal.clientId,
        saleDate: deal.saleDate,
        currencyCode: currency,
        agreedPrice: agreed,
        categoryId: deal.categoryId || null,
        startDate: deal.startDate || null,
        estimatedDeliveryDate: deal.estimatedDeliveryDate || null,
        notes: deal.notes.trim() || null,
        installments: deal.gift ? [] : plan.map((item) => ({ amount: parseMoneyInput(item.amount), dueDate: item.dueDate, concept: `${project.name} — ${item.label.toLowerCase()}`.slice(0, 200) })),
        ...(recurring.enabled
          ? { recurring: { name: recurring.name.trim(), amount: parseMoneyInput(recurring.amount), billingCycle: recurring.billingCycle, startDate: recurring.startDate, categoryId: deal.categoryId || undefined } }
          : {}),
      });
      setDeployed(sale);
    } catch (error) {
      const details = error?.details ?? error?.response?.data?.error?.details;
      setServerError({ message: errorMessage(error), details: Array.isArray(details) ? details : [] });
      toast.error(errorMessage(error), { title: 'No se pudo registrar la venta' });
    } finally {
      setSaving(false);
    }
  };

  if (deployed) return <SaleDeploy sale={deployed} project={project} clientName={client?.name} onDone={() => onSaved(deployed)} />;
  if (!lookups) return <p className="sell__loading">Cargando clientes y categorías…</p>;
  if (!lookups.incomeCategories) {
    return (
      <Alert tone="warning" title="Necesitas acceso a Finanzas">
        Para vender un proyecto se generan cuentas por cobrar: pide el permiso de ver Finanzas.
      </Alert>
    );
  }

  const cycle = SERVICE_CYCLES[recurring.billingCycle];

  return (
    <div className="sell">
      <ol className="sell__steps" aria-label="Pasos de la venta">
        {STEPS.map(({ key, label, icon: Icon }, index) => {
          const skipped = deal.gift && key === 'plan';
          return (
            <li key={key} className={`sell__step${index === step ? ' sell__step--active' : ''}${index < step ? ' sell__step--done' : ''}${skipped ? ' sell__step--skipped' : ''}`} aria-current={index === step ? 'step' : undefined}>
              <span className="sell__step-icon" aria-hidden="true">
                <Icon />
              </span>
              <span className="sell__step-label">{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="sell__body" key={step}>
        {step === 0 && (
          <div className="sell__grid">
            <Select
              label="Cliente"
              required
              className="sell__full"
              placeholder="Elige el cliente"
              options={clients.map((c) => ({ value: c.id, label: c.tradeName ? `${c.name} (${c.tradeName})` : c.name }))}
              value={deal.clientId}
              onChange={setDealField('clientId')}
              error={errors.clientId}
            />
            <div className="sell__price sell__full">
              <div className="sell__price-head">
                <span className="sell__price-list">
                  <Tag aria-hidden="true" />
                  Precio de lista: <strong>{listPrice ? formatMoney(listPrice, project.currencyCode) : 'sin definir'}</strong>
                </span>
                <label className="sell__gift">
                  <Switch checked={deal.gift} label="Es un regalo" onChange={(v) => setDeal((s) => ({ ...s, gift: v }))} />
                  <Gift aria-hidden="true" /> Regalo
                </label>
              </div>
              {!deal.gift && (
                <>
                  <Input
                    label={`Precio acordado (${currency})`}
                    required
                    inputMode="decimal"
                    placeholder="1.500.000"
                    value={deal.price}
                    onChange={setDealField('price')}
                    error={errors.price}
                    hint={agreed && /[1-9]/.test(agreed) ? `Se guardará como ${formatMoney(agreed, currency)}` : 'Puede ser el de lista o uno con descuento.'}
                  />
                  <div className="sell__price-actions">
                    {listPrice && (
                      <Button size="sm" variant="ghost" onClick={() => setDeal((s) => ({ ...s, price: plainAmount(listPrice), currencyCode: project.currencyCode }))}>
                        Usar precio de lista
                      </Button>
                    )}
                    {discount && (
                      <span className="sell__discount">
                        Descuento de {formatMoney(discount.amount, currency)} ({discount.percent} %)
                      </span>
                    )}
                  </div>
                </>
              )}
              {deal.gift && <p className="sell__gift-note">Se registra la venta en 0: no se generan cuotas. Puedes dejarle mensualidad en el paso 3.</p>}
            </div>
            <Input label="Fecha de la venta" type="date" required max={today} value={deal.saleDate} onChange={setDealField('saleDate')} error={errors.saleDate} />
            <Select
              label="Moneda"
              options={(lookups.currencies ?? []).map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))}
              value={currency}
              onChange={setDealField('currencyCode')}
            />
            {!deal.gift && (
              <Select
                label="Categoría de ingreso"
                required
                className="sell__full"
                placeholder="Elige la categoría"
                options={categoryOptions(lookups.incomeCategories)}
                value={deal.categoryId}
                onChange={setDealField('categoryId')}
                error={errors.categoryId}
              />
            )}
            <Input label="Inicio del trabajo" type="date" value={deal.startDate} onChange={setDealField('startDate')} />
            <Input label="Entrega estimada" type="date" min={deal.startDate || undefined} value={deal.estimatedDeliveryDate} onChange={setDealField('estimatedDeliveryDate')} error={errors.estimatedDeliveryDate} />
            <Textarea label="Notas" rows={2} className="sell__full" value={deal.notes} onChange={setDealField('notes')} />
          </div>
        )}

        {step === 1 && (
          <div className="sell__plan">
            <p className="sell__lead">
              El cliente pagará <strong>{formatMoney(agreed, currency)}</strong>. Cada pago será una cuenta por cobrar con su vencimiento; la ganancia entra cuando él pague.
            </p>
            <div className="sell__grid sell__grid--three">
              <Input label="Anticipo (opcional)" inputMode="decimal" placeholder="0" value={planInput.advance} onChange={setPlanField('advance')} hint="Vence el día de la venta." />
              <Input label="Número de cuotas" type="number" min="1" max="60" value={planInput.count} onChange={setPlanField('count')} />
              <Input label="Primera cuota" type="date" min={deal.saleDate} value={firstDate} onChange={setPlanField('firstDate')} hint="Las demás, cada mes." />
            </div>
            <ul className="sell__installments">
              {plan.map((item, index) => (
                <li key={item.key} className="sell__installment" style={{ '--i': index }}>
                  <span className="sell__installment-label">{item.label}</span>
                  <Input aria-label={`Monto de ${item.label}`} inputMode="decimal" value={item.amount} onChange={(e) => editItem(index, 'amount', e.target.value)} />
                  <Input aria-label={`Vencimiento de ${item.label}`} type="date" min={deal.saleDate} value={item.dueDate} onChange={(e) => editItem(index, 'dueDate', e.target.value)} />
                  <Button variant="ghost" size="sm" icon={Trash2} aria-label={`Quitar ${item.label}`} onClick={() => removeItem(index)} disabled={plan.length === 1} />
                </li>
              ))}
            </ul>
            <div className={`sell__plan-total${planGap === '0.00' ? ' sell__plan-total--ok' : ''}`}>
              <span>Suma de las cuotas</span>
              <strong>{planTotal !== null ? formatMoney(planTotal, currency) : '—'}</strong>
              {planGap && planGap !== '0.00' && (
                <span className="sell__plan-gap">{planGap.startsWith('-') ? `Sobran ${formatMoney(planGap.slice(1), currency)}` : `Faltan ${formatMoney(planGap, currency)}`}</span>
              )}
            </div>
            {planEdited && (
              <Button size="sm" variant="ghost" onClick={() => setCustomPlan(null)}>
                Volver a repartir en partes iguales
              </Button>
            )}
            {errors.plan && <Alert tone="danger" title="Revisa el plan de pagos">{errors.plan}</Alert>}
          </div>
        )}

        {step === 2 && (
          <div className="sell__recurring">
            <div className="sell__recurring-head">
              <div>
                <p className="sell__recurring-title">
                  <Repeat aria-hidden="true" /> Dejar mensualidad
                </p>
                <p className="sell__recurring-text">Hosting, nube y mantenimiento: así el proyecto sigue dejando ingresos cada mes, cada año o cada 2 años.</p>
              </div>
              <Switch checked={recurring.enabled} label="Dejar mensualidad" disabled={!canContracts} onChange={(v) => setRecurring((s) => ({ ...s, enabled: v }))} />
            </div>
            {!canContracts && <Alert tone="info" title="Sin permiso de contratos">Crear la mensualidad exige el permiso de crear contratos. La venta se registra sin ella.</Alert>}
            {recurring.enabled && (
              <div className="sell__grid">
                <Input label="¿Qué se cobra?" required className="sell__full" value={recurring.name} onChange={setRecurringField('name')} error={errors.recName} />
                <Input label={`Valor (${currency})`} required inputMode="decimal" placeholder="150.000" value={recurring.amount} onChange={setRecurringField('amount')} error={errors.recAmount} />
                <Select label="Cada cuánto" options={Object.entries(SERVICE_CYCLES).map(([value, { label }]) => ({ value, label }))} value={recurring.billingCycle} onChange={setRecurringField('billingCycle')} />
                <Input label="Primer cobro" type="date" required value={recurring.startDate} onChange={setRecurringField('startDate')} error={errors.recStart} hint="Desde ahí se cobra en Contratos › Cobros." />
                {deal.gift && (
                  <Select
                    label="Categoría de ingreso"
                    required
                    placeholder="Elige la categoría"
                    options={categoryOptions(lookups.incomeCategories)}
                    value={deal.categoryId}
                    onChange={setDealField('categoryId')}
                    error={errors.recCategory}
                  />
                )}
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="sell__review">
            <div className="sell__summary">
              <p className="sell__summary-eyebrow">
                <Sparkles aria-hidden="true" /> {project.code} · {project.name}
              </p>
              <p className="sell__summary-client">{client?.name}</p>
              <p className="sell__summary-price">{deal.gift ? 'Regalo' : formatMoney(agreed, currency)}</p>
              {discount && <p className="sell__summary-discount">Precio de lista {formatMoney(listPrice, project.currencyCode)} · descuento {discount.percent} %</p>}
            </div>
            <dl className="sell__facts">
              <div><dt>Fecha de la venta</dt><dd>{formatDateOnly(deal.saleDate)}</dd></div>
              <div><dt>Entrega estimada</dt><dd>{deal.estimatedDeliveryDate ? formatDateOnly(deal.estimatedDeliveryDate) : 'Sin definir'}</dd></div>
              <div>
                <dt>Plan de pagos</dt>
                <dd>{deal.gift ? 'Sin cuotas' : `${plan.length} pago${plan.length === 1 ? '' : 's'} · el primero el ${formatDateOnly(plan[0]?.dueDate)}`}</dd>
              </div>
              <div>
                <dt>Mensualidad</dt>
                <dd>{recurring.enabled ? `${formatMoney(parseMoneyInput(recurring.amount), currency)} ${cycle.short} desde el ${formatDateOnly(recurring.startDate)}` : 'Sin mensualidad'}</dd>
              </div>
            </dl>
            <p className="sell__note">
              <HandCoins aria-hidden="true" /> Se emiten {deal.gift ? 'ninguna cuenta por cobrar' : `${plan.length} cuenta${plan.length === 1 ? '' : 's'} por cobrar`}; la utilidad sube cuando el cliente pague.
            </p>
            {serverError && (
              <Alert tone="danger" title={serverError.message}>
                {serverError.details.map((d) => d.message).join(' · ')}
              </Alert>
            )}
          </div>
        )}
      </div>

      <div className="sell__actions">
        {step === 0 ? (
          <Button variant="ghost" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
        ) : (
          <Button variant="ghost" icon={ArrowLeft} onClick={back} disabled={saving}>
            Atrás
          </Button>
        )}
        {step < 3 ? (
          <Button onClick={next}>
            Siguiente <ArrowRight aria-hidden="true" className="sell__next-icon" />
          </Button>
        ) : (
          <Button icon={HandCoins} onClick={submit} loading={saving}>
            Registrar venta
          </Button>
        )}
      </div>
    </div>
  );
}

const DEPLOY_SPEED = 16;
const DEPLOY_GAP = 120;

/** Terminal que «despliega» la venta recién registrada y luego abre su detalle. */
function SaleDeploy({ sale, project, clientName, onDone }) {
  const count = sale.payments.installments;
  const lines = [
    { kind: 'cmd', text: `nexcore vender ${project.code}` },
    { kind: 'step', text: `cliente ${(clientName ?? sale.client?.name ?? '').slice(0, 28)}`, done: true },
    { kind: 'step', text: sale.isGift ? 'regalo registrado' : `precio acordado ${formatMoney(sale.agreedPrice, sale.currencyCode)}`, done: true },
    ...(count ? [{ kind: 'bar', text: `emitiendo ${count} cuenta${count === 1 ? '' : 's'} por cobrar` }] : []),
    ...(sale.contract ? [{ kind: 'step', text: `mensualidad ${sale.contract.code} activa`, done: true }] : []),
    { kind: 'ok', text: `${sale.code} lista` },
  ];
  const { total } = timeLines(lines, DEPLOY_SPEED, DEPLOY_GAP);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(onDone, reduced ? 600 : total + 900);
    return () => clearTimeout(timer);
    // Una sola vez al montarse: onDone cambia en cada render del padre y reiniciaría la espera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="sell-deploy" role="status" aria-live="polite">
      <Terminal lines={lines} speed={DEPLOY_SPEED} gap={DEPLOY_GAP} />
      <p className="sr-only">Venta {sale.code} registrada.</p>
      <Button variant="ghost" size="sm" onClick={onDone}>
        Ver la venta
      </Button>
    </div>
  );
}

