import { Percent } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createDocument, recordPaidExpense, updateDocument } from '../../../api/finance.api';
import { Alert } from '../../../components/Alert/Alert';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Segmented } from '../../../components/Segmented/Segmented';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { addDays, todayIn } from '../../../utils/dates';
import { addDecimal, percentOf } from '../../../utils/decimal';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber, normalizeRateInput } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { DEFAULT_VAT_PERCENT, DOCUMENT_KINDS } from '../finance-documents';
import { categoryOptions, moneyValidator } from '../finance-labels';

/**
 * Crear o editar una cuenta por cobrar o por pagar (`kind`).
 * state: { mode: 'create' } | { mode: 'edit', document } | { mode: 'paid' }
 *   'paid' = "gasto ya pagado" (solo cuentas por pagar): la cuenta emitida y su
 *   egreso confirmado en un paso.
 * lookups: de GET /lookups/finance.
 * onSaved(document)
 */
export function DocumentFormModal({ kind, state, lookups, onClose, onSaved }) {
  const config = DOCUMENT_KINDS[kind];
  const doc = state?.document;
  const issued = Boolean(doc && doc.status !== 'draft');
  const paid = state?.mode === 'paid';
  const title = paid ? 'Registrar gasto ya pagado' : doc ? (issued ? `Corregir ${doc.code}` : 'Editar borrador') : config.newLabel;
  const description = paid
    ? 'Para lo que ya salió de una cuenta (por ejemplo, el VPS pagado con la tarjeta): se registra la cuenta por pagar emitida y su egreso, en un solo paso.'
    : doc
      ? undefined
      : 'Se guarda como borrador hasta emitirla: al emitir recibe su código y ya no cambian sus importes.';
  return (
    <Modal open={Boolean(state && lookups)} onClose={onClose} size={issued ? 'md' : 'lg'} title={title} description={description}>
      {state && lookups && (
        <DocumentForm key={doc?.id ?? state.mode} config={config} doc={doc} paid={paid} lookups={lookups} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

const amountText = (value) => (value ? formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : '');
const RATE_PATTERN = /^\d{1,12}([.,]\d{1,6})?$/;
const rateValidator = (required) => (value) => {
  const text = String(value ?? '').trim();
  if (!text) return required ? 'Escribe la tasa usada' : true;
  return RATE_PATTERN.test(text) || 'Escribe la tasa con máximo 6 decimales';
};
const rateOrUndefined = (value) => (String(value ?? '').trim() ? normalizeRateInput(value) : undefined);

function DocumentForm({ config, doc, paid, lookups, onCancel, onSaved }) {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const today = todayIn(me.company?.timezone);
  const issued = Boolean(doc && doc.status !== 'draft');
  const intent = useRef('draft');

  if (issued) return <IssuedForm config={config} doc={doc} onCancel={onCancel} onSaved={onSaved} toast={toast} />;

  return (
    <DraftForm
      config={config}
      doc={doc}
      paid={paid}
      lookups={lookups}
      today={today}
      canIssue={can('finance.approve') && !doc && !paid}
      intent={intent}
      toast={toast}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
}

/** "Imputar a" en cuentas por pagar. */
const IMPUTE_OPTIONS = [
  { value: 'project', label: 'Proyecto' },
  { value: 'server', label: 'Servidor' },
  { value: 'general', label: 'General' },
];
const IMPUTE_HINTS = {
  project: 'El costo queda imputado directamente a este proyecto.',
  server: 'El costo se reparte entre los proyectos del servidor según el reparto vigente en la fecha de emisión; lo no repartido es costo general.',
  general: 'Costo general de Nexoon: no se imputa a ningún proyecto ni servidor.',
};

const DRAFT_FIELDS = ['partyId', 'projectId', 'serverId', 'categoryId', 'concept', 'issueDate', 'dueDate', 'currencyCode', 'subtotal', 'taxAmount', 'externalInvoiceNumber', 'notes'];

function DraftForm({ config, doc, paid, lookups, today, canIssue, intent, toast, onCancel, onSaved }) {
  const terms = lookups.defaultPaymentTermsDays ?? 30;
  const base = lookups.baseCurrency;
  const accounts = lookups.accounts ?? [];
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    getValues,
    getFieldState,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({
    defaultValues: {
      partyId: doc?.[config.partyAs]?.id ?? '',
      projectId: doc?.project?.id ?? '',
      serverId: doc?.server?.id ?? '',
      imputeTo: doc?.server ? 'server' : doc?.project ? 'project' : 'general',
      categoryId: doc?.category?.id ?? '',
      concept: doc?.concept ?? '',
      issueDate: doc?.issueDate ?? today,
      dueDate: doc?.dueDate ?? addDays(today, terms),
      currencyCode: doc?.currencyCode ?? base,
      subtotal: amountText(doc?.subtotal),
      taxAmount: doc ? amountText(doc.taxAmount) : '',
      externalInvoiceNumber: doc?.externalInvoiceNumber ?? '',
      notes: doc?.notes ?? '',
      exchangeRate: '',
      // Solo "gasto ya pagado"
      paymentAccountId: accounts.find((a) => a.currencyCode === base)?.id ?? accounts[0]?.id ?? '',
      paymentDate: today,
      paymentMethodId: '',
      paymentReference: '',
      allocationRate: '',
      paymentRate: '',
    },
  });

  const [partyId, issueDate, currencyCode, subtotal, taxAmount, paymentAccountId, imputeTo] = useWatch({
    control,
    name: ['partyId', 'issueDate', 'currencyCode', 'subtotal', 'taxAmount', 'paymentAccountId', 'imputeTo'],
  });
  register('imputeTo');
  const servers = (lookups.servers ?? []).filter((s) => s.status !== 'cancelled' || s.id === doc?.server?.id);
  const parsedSubtotal = parseMoneyInput(subtotal);
  const parsedTax = parseMoneyInput(taxAmount);
  const validAmount = (v) => typeof v === 'string' && /^\d{1,16}(\.\d{1,2})?$/.test(v);
  const total = validAmount(parsedSubtotal) ? addDecimal(parsedSubtotal, validAmount(parsedTax) ? parsedTax : '0') : null;
  const foreign = currencyCode !== base;

  // Gasto ya pagado: qué tasas hacen falta según la moneda del gasto y de la cuenta.
  const account = accounts.find((a) => a.id === paymentAccountId);
  const accountCurrency = account?.currencyCode;
  const showDocRate = paid && foreign; // gasto en otra moneda → a la base
  const docRateRequired = showDocRate && accountCurrency === base; // es la conversión que realmente se pagó
  const thirdCurrency = paid && account && accountCurrency !== currencyCode && accountCurrency !== base && foreign;
  const unsupported = paid && account && !foreign && accountCurrency !== base; // gasto en base pagado desde cuenta en otra moneda

  // Mientras no se toque el vencimiento, sigue a la emisión con el plazo de Preferencias.
  useEffect(() => {
    if (!issueDate || getFieldState('dueDate').isDirty) return;
    setValue('dueDate', addDays(issueDate, terms));
  }, [issueDate, terms, setValue, getFieldState]);
  // Gasto ya pagado: la fecha del pago sigue a la de la factura mientras no se toque.
  useEffect(() => {
    if (!paid || !issueDate || getFieldState('paymentDate').isDirty) return;
    setValue('paymentDate', issueDate > today ? today : issueDate);
  }, [paid, issueDate, today, setValue, getFieldState]);

  const selectableProjects = (lookups.projects ?? []).filter((p) => !p.isArchived || p.id === doc?.project?.id);
  const projects = selectableProjects.filter((p) => config.projectFilter(p, partyId));
  const parties = lookups[config.partyLookup] ?? [];

  const onPartyChange = (event) => {
    const nextId = event.target.value;
    // El proyecto elegido deja de valer si cambia el cliente (cuentas por cobrar).
    const project = selectableProjects.find((p) => p.id === getValues('projectId'));
    if (project && !config.projectFilter(project, nextId)) setValue('projectId', '', { shouldDirty: true });
    // Proveedor: se propone su categoría habitual si aún no se eligió otra.
    if (config.defaultCategoryField && !getFieldState('categoryId').isDirty) {
      const party = parties.find((p) => p.id === nextId);
      const suggested = party?.[config.defaultCategoryField];
      if (suggested && categoriesById.has(suggested)) setValue('categoryId', suggested, { shouldDirty: true, shouldValidate: true });
    }
  };

  const selectableParties = parties.filter((p) => !p.isArchived || p.id === doc?.[config.partyAs]?.id);
  const categories = categoryOptions(lookups[config.categoryLookup]);
  const categoriesById = new Set(categories.map((c) => c.value));
  if (doc?.category && !categoriesById.has(doc.category.id)) categories.push({ value: doc.category.id, label: `${doc.category.name} (inactiva)` });
  const currencies = lookups.currencies.map((c) => ({ value: c.code, label: c.code }));

  const applyVat = () => {
    if (!validAmount(parsedSubtotal)) {
      setError('subtotal', { type: 'manual', message: 'Escribe primero el subtotal' }, { shouldFocus: true });
      return;
    }
    setValue('taxAmount', amountText(percentOf(parsedSubtotal, DEFAULT_VAT_PERCENT)), { shouldDirty: true, shouldValidate: true });
  };

  /** Proyecto y servidor según "Imputar a" (excluyentes). */
  const imputation = (values) =>
    config.serverLink
      ? { projectId: values.imputeTo === 'project' ? values.projectId || null : null, serverId: values.imputeTo === 'server' ? values.serverId || null : null }
      : { projectId: values.projectId || null };

  const toPayload = (values) => ({
    [config.partyField]: values.partyId,
    ...imputation(values),
    categoryId: values.categoryId,
    concept: values.concept.trim(),
    issueDate: values.issueDate,
    dueDate: paid ? values.issueDate : values.dueDate,
    currencyCode: values.currencyCode,
    subtotal: parseMoneyInput(values.subtotal),
    taxAmount: parseMoneyInput(values.taxAmount) || '0',
    externalInvoiceNumber: values.externalInvoiceNumber.trim() || null,
    notes: values.notes.trim() || null,
  });

  /** Gasto ya pagado: arma las tasas según el caso (ver arriba). */
  const toPaidPayload = (values) => {
    const docRate = rateOrUndefined(values.exchangeRate);
    const payment = {
      financialAccountId: values.paymentAccountId,
      paymentDate: values.paymentDate,
      paymentMethodId: values.paymentMethodId || null,
      reference: values.paymentReference.trim() || null,
    };
    if (accountCurrency !== currencyCode) {
      payment.allocationRate = accountCurrency === base ? docRate : rateOrUndefined(values.allocationRate);
    }
    if (accountCurrency !== base) {
      payment.exchangeRate = accountCurrency === currencyCode ? docRate : rateOrUndefined(values.paymentRate);
    }
    return { ...toPayload(values), exchangeRate: docRate, payment };
  };

  const serverFields = {
    ...Object.fromEntries(DRAFT_FIELDS.map((f) => [f, f])),
    [config.partyField]: 'partyId',
    exchangeRate: 'exchangeRate',
    'payment.financialAccountId': 'paymentAccountId',
    'payment.paymentDate': 'paymentDate',
    'payment.paymentMethodId': 'paymentMethodId',
    'payment.reference': 'paymentReference',
    'payment.allocationRate': accountCurrency === base ? 'exchangeRate' : 'allocationRate',
    'payment.exchangeRate': accountCurrency === currencyCode ? 'exchangeRate' : 'paymentRate',
    paymentDate: 'paymentDate',
    financialAccountId: 'paymentAccountId',
  };

  const onSubmit = async (values) => {
    const issueNow = intent.current === 'issue';
    try {
      let saved;
      if (paid) {
        const { payable, payment } = await recordPaidExpense(toPaidPayload(values));
        toast.success(`${payable.code} quedó registrada y pagada con ${payment.code}.`);
        saved = payable;
      } else if (doc) {
        const payload = toPayload(values);
        // Al cambiar "Imputar a" se envían proyecto y servidor juntos (uno de los dos queda vacío).
        const changes = Object.fromEntries(
          Object.entries(payload).filter(
            ([field]) => dirtyFields[field === config.partyField ? 'partyId' : field] || (dirtyFields.imputeTo && (field === 'projectId' || field === 'serverId'))
          )
        );
        saved = await updateDocument(config.kind, doc.id, changes);
        toast.success('El borrador se actualizó.');
      } else {
        const payload = toPayload(values);
        if (issueNow) {
          payload.issue = true;
          if (foreign && values.exchangeRate.trim()) payload.exchangeRate = normalizeRateInput(values.exchangeRate);
        }
        saved = await createDocument(config.kind, payload);
        toast.success(issueNow ? `${saved.code} quedó emitida.` : 'Se guardó el borrador.');
      }
      onSaved(saved);
    } catch (error) {
      if (error?.code === 'VALIDATION_ERROR' && error.details?.length) {
        let applied = false;
        error.details.forEach(({ field, message }, index) => {
          const target = serverFields[field];
          if (target) {
            setError(target, { type: 'server', message }, { shouldFocus: index === 0 });
            applied = true;
          }
        });
        if (applied) return;
      }
      // Factura del proveedor ya registrada (409 en el campo).
      if (error?.status === 409 && serverFields[error.details?.[0]?.field]) {
        setError(serverFields[error.details[0].field], { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      if (applyServerErrors(error, setError, DRAFT_FIELDS)) return;
      toast.error(errorMessage(error), { title: paid ? 'No se pudo registrar el gasto' : issueNow ? 'No se pudo emitir' : 'No se pudo guardar' });
    }
  };

  const submitAs = (kind) => () => {
    intent.current = kind;
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="finance-form__section">
        <h4 className="finance-form__title">Qué se {config.kind === 'receivable' ? 'cobra' : 'paga'}</h4>
        <div className="finance-form__grid">
          <Select
            label={config.partyLabel}
            required
            options={[{ value: '', label: config.partyPlaceholder }, ...selectableParties.map((p) => ({ value: p.id, label: p.isArchived ? `${p.name} (archivado)` : p.name }))]}
            error={errors.partyId?.message}
            {...register('partyId', { required: config.partyPlaceholder, onChange: onPartyChange })}
          />
          {config.serverLink ? (
            <div className="finance-form__impute finance-form__full">
              <span className="finance-form__impute-label">Imputar a</span>
              <Segmented
                label="Imputar el costo a"
                options={IMPUTE_OPTIONS}
                value={imputeTo}
                onChange={(next) => setValue('imputeTo', next, { shouldDirty: true })}
              />
            </div>
          ) : (
            <Select
              label="Proyecto"
              hint={config.projectHint}
              options={[{ value: '', label: 'Sin proyecto' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
              error={errors.projectId?.message}
              {...register('projectId')}
            />
          )}
          {config.serverLink && imputeTo === 'project' && (
            <Select
              label="Proyecto"
              required
              className="finance-form__full"
              hint={IMPUTE_HINTS.project}
              options={[{ value: '', label: 'Elige el proyecto' }, ...projects.map((p) => ({ value: p.id, label: `${p.code} · ${p.name}` }))]}
              error={errors.projectId?.message}
              {...register('projectId', { validate: (v, values) => values.imputeTo !== 'project' || Boolean(v) || 'Elige el proyecto' })}
            />
          )}
          {config.serverLink && imputeTo === 'server' && (
            <Select
              label="Servidor"
              required
              className="finance-form__full"
              hint={servers.length ? IMPUTE_HINTS.server : 'Aún no hay servidores registrados en Infraestructura.'}
              options={[{ value: '', label: 'Elige el servidor' }, ...servers.map((s) => ({ value: s.id, label: s.status === 'cancelled' ? `${s.name} (cancelado)` : s.name }))]}
              error={errors.serverId?.message}
              {...register('serverId', { validate: (v, values) => values.imputeTo !== 'server' || Boolean(v) || 'Elige el servidor' })}
            />
          )}
          {config.serverLink && imputeTo === 'general' && <p className="finance-form__impute-hint finance-form__full">{IMPUTE_HINTS.general}</p>}
          <Input
            label="Concepto"
            required
            data-autofocus
            placeholder={config.kind === 'receivable' ? 'Desarrollo del portal — anticipo 50 %' : 'VPS KVM 4 — noviembre'}
            className="finance-form__full"
            error={errors.concept?.message}
            {...register('concept', {
              validate: (value) => (value.trim().length >= 3 && value.trim().length <= 200) || 'El concepto debe tener entre 3 y 200 caracteres',
            })}
          />
          <Select
            label={config.categoryLabel}
            required
            hint={config.defaultCategoryField ? 'Se propone la habitual del proveedor.' : undefined}
            options={[{ value: '', label: 'Elige la categoría' }, ...categories]}
            error={errors.categoryId?.message}
            {...register('categoryId', { required: 'Elige la categoría' })}
          />
          <Input
            label={config.externalLabel}
            placeholder="FE-1203"
            hint={config.externalHint}
            error={errors.externalInvoiceNumber?.message}
            {...register('externalInvoiceNumber', { maxLength: { value: 60, message: 'Máximo 60 caracteres' } })}
          />
        </div>
      </section>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Fechas</h4>
        <div className="finance-form__grid">
          <Input
            label={paid ? 'Fecha de la factura' : 'Emisión'}
            type="date"
            error={errors.issueDate?.message}
            {...register('issueDate', { required: 'Elige la fecha' })}
          />
          {paid ? (
            <Input
              label="Fecha del pago"
              type="date"
              min={issueDate}
              max={today}
              error={errors.paymentDate?.message}
              {...register('paymentDate', {
                required: 'Elige la fecha',
                validate: (value, all) => (value > today ? 'No puede ser futura' : !all.issueDate || value >= all.issueDate || 'No puede ser anterior a la factura'),
              })}
            />
          ) : (
            <Input
              label="Vencimiento"
              type="date"
              min={issueDate}
              hint={`Por defecto, ${terms} días después de la emisión (Preferencias).`}
              error={errors.dueDate?.message}
              {...register('dueDate', {
                required: 'Elige la fecha',
                validate: (value, all) => !all.issueDate || value >= all.issueDate || 'No puede ser anterior a la emisión',
              })}
            />
          )}
        </div>
      </section>

      <section className="finance-form__section">
        <h4 className="finance-form__title">Valores</h4>
        <div className="finance-form__grid finance-form__grid--amounts">
          <Select label="Moneda" options={currencies} error={errors.currencyCode?.message} {...register('currencyCode')} />
          <Input
            label="Subtotal"
            required
            inputMode="decimal"
            suffix={currencyCode}
            placeholder="0"
            error={errors.subtotal?.message}
            {...register('subtotal', { validate: moneyValidator(parseMoneyInput, { required: true }) })}
          />
          <Input
            label="IVA"
            inputMode="decimal"
            placeholder="0"
            hint="Déjalo vacío si no aplica."
            error={errors.taxAmount?.message}
            action={
              <button type="button" className="finance-form__inline-action" onClick={applyVat} title={`Calcular el ${DEFAULT_VAT_PERCENT} % del subtotal`}>
                <Percent aria-hidden="true" /> {DEFAULT_VAT_PERCENT}
              </button>
            }
            {...register('taxAmount', { validate: moneyValidator(parseMoneyInput) })}
          />
          <div className="finance-form__total" aria-live="polite">
            <span>Total</span>
            <strong className="tabular-nums">{total ? formatMoney(total, currencyCode) : '—'}</strong>
          </div>
        </div>
        {((canIssue && foreign) || showDocRate) && (
          <Input
            label={`Tasa ${currencyCode} → ${base}${docRateRequired ? '' : canIssue ? ' (solo para emitir)' : ''}`}
            inputMode="decimal"
            required={docRateRequired}
            placeholder={docRateRequired ? 'La tasa con la que se pagó' : 'Si la dejas vacía, se usa la registrada del día'}
            hint={docRateRequired ? `Se pagó en ${base}: escribe la tasa que aplicó el banco o la tarjeta.` : undefined}
            error={errors.exchangeRate?.message}
            {...register('exchangeRate', { validate: rateValidator(docRateRequired) })}
          />
        )}
      </section>

      {paid && (
        <section className="finance-form__section">
          <h4 className="finance-form__title">Cómo se pagó</h4>
          {accounts.length === 0 ? (
            <Alert tone="warning" title="No hay cuentas activas">
              Crea primero la cuenta (banco, caja o tarjeta) en la pestaña Cuentas.
            </Alert>
          ) : (
            <div className="finance-form__grid">
              <Select
                label="Cuenta"
                required
                options={accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currencyCode}` }))}
                error={errors.paymentAccountId?.message}
                {...register('paymentAccountId', { required: 'Elige la cuenta' })}
              />
              <Select
                label="Método de pago"
                options={[{ value: '', label: 'Sin especificar' }, ...(lookups.paymentMethods ?? []).map((m) => ({ value: m.id, label: m.name }))]}
                error={errors.paymentMethodId?.message}
                {...register('paymentMethodId')}
              />
              <Input
                label="Referencia"
                placeholder="N.º de transacción o comprobante"
                hint="Si la dejas vacía, se usa el número de factura."
                className="finance-form__full"
                error={errors.paymentReference?.message}
                {...register('paymentReference', { maxLength: { value: 100, message: 'Máximo 100 caracteres' } })}
              />
              {thirdCurrency && (
                <>
                  <Input
                    label={`Tasa ${currencyCode} → ${accountCurrency}`}
                    required
                    inputMode="decimal"
                    error={errors.allocationRate?.message}
                    {...register('allocationRate', { validate: rateValidator(true) })}
                  />
                  <Input
                    label={`Tasa ${accountCurrency} → ${base}`}
                    inputMode="decimal"
                    placeholder="Vacía: la registrada del día"
                    error={errors.paymentRate?.message}
                    {...register('paymentRate', { validate: rateValidator(false) })}
                  />
                </>
              )}
            </div>
          )}
          {unsupported && (
            <Alert tone="warning" title="Combinación no disponible en un paso">
              El gasto está en {base} y la cuenta en {accountCurrency}. Regístralo como cuenta por pagar y luego su pago, indicando el monto exacto que salió.
            </Alert>
          )}
        </section>
      )}

      <Textarea label="Notas" rows={2} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />

      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        {paid ? (
          <Button type="submit" loading={isSubmitting} disabled={isSubmitting || unsupported || accounts.length === 0}>
            Registrar gasto pagado
          </Button>
        ) : (
          <>
            <Button
              type="submit"
              variant={canIssue ? 'secondary' : 'primary'}
              loading={isSubmitting && intent.current === 'draft'}
              disabled={(doc && !isDirty) || isSubmitting}
              onClick={submitAs('draft')}
            >
              {doc ? 'Guardar cambios' : 'Guardar borrador'}
            </Button>
            {canIssue && (
              <Button type="submit" loading={isSubmitting && intent.current === 'issue'} disabled={isSubmitting} onClick={submitAs('issue')}>
                Guardar y emitir
              </Button>
            )}
          </>
        )}
      </div>
    </form>
  );
}

/** Emitida: solo se corrigen el número de factura externa y las notas. */
function IssuedForm({ config, doc, onCancel, onSaved, toast }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields, isDirty },
  } = useForm({ defaultValues: { externalInvoiceNumber: doc.externalInvoiceNumber ?? '', notes: doc.notes ?? '' } });

  const onSubmit = async (values) => {
    try {
      const changes = {};
      if (dirtyFields.externalInvoiceNumber) changes.externalInvoiceNumber = values.externalInvoiceNumber.trim() || null;
      if (dirtyFields.notes) changes.notes = values.notes.trim() || null;
      const saved = await updateDocument(config.kind, doc.id, changes);
      toast.success(`${doc.code} se actualizó.`);
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, ['externalInvoiceNumber', 'notes'])) return;
      if (error.status === 409 && error.details?.[0]?.field === 'externalInvoiceNumber') {
        setError('externalInvoiceNumber', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar' });
    }
  };

  return (
    <form className="finance-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Alert tone="info" title="Documento emitido">
        Sus importes, {config.partyLabel.toLowerCase()}, moneda y fechas ya no cambian. Si algo está mal, anúlalo con su motivo y crea otro.
      </Alert>
      <Input
        label={config.externalLabel}
        data-autofocus
        error={errors.externalInvoiceNumber?.message}
        {...register('externalInvoiceNumber', { maxLength: { value: 60, message: 'Máximo 60 caracteres' } })}
      />
      <Textarea label="Notas" rows={3} error={errors.notes?.message} {...register('notes', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} />
      <div className="finance-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}
