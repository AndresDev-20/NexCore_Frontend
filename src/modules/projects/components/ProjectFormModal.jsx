import { CalendarDays, FolderKanban, GitBranch, Globe, Info, Lock } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createProject, updateProject } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { CLOSED_STATUSES, PROJECT_CATEGORIES, PROJECT_PRIORITIES, PROJECT_STATUSES, STATUS_ORDER } from '../project-labels';
import { useProjectLookups } from '../hooks/useProjectLookups';
import { TechnologiesInput } from './TechnologiesInput';
import '../Projects.css';

const FIELDS = [
  'name', 'category', 'description', 'priority', 'clientId', 'opportunityId', 'managerEmployeeId',
  'startDate', 'estimatedDeliveryDate', 'actualDeliveryDate', 'technologies', 'repositoryUrl', 'productionUrl',
  'developmentPrice', 'currencyCode',
];

/** "https://" si falta (la API exige la URL completa). */
const withProtocol = (url) => {
  const value = url.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
};

/**
 * Crear o editar un proyecto.
 * state: { mode: 'create', initial? } | { mode: 'edit', project }
 * `initial` permite abrirlo ya diligenciado (p. ej. desde una oportunidad ganada).
 * El estado no se edita aquí (tiene su acción con historial).
 */
export function ProjectFormModal({ state, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? `Editar ${state.project.code}` : 'Nuevo proyecto'}
      description={editing ? state.project.name : 'El código (PRJ-…) se asigna automáticamente al crearlo.'}
    >
      {state && <ProjectFormLoader key={state.project?.id ?? 'new'} state={state} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

/**
 * Espera las listas (clientes, oportunidades, colaboradores) antes de montar el
 * formulario: si se monta antes, los <select> no tienen aún la opción del valor
 * inicial y muestran "Sin cliente" aunque el valor sí esté (confunde al usuario).
 */
function ProjectFormLoader(props) {
  const lookups = useProjectLookups();
  if (!lookups.available) {
    return (
      <div className="project-form" aria-busy="true" aria-label="Cargando el formulario">
        <Skeleton height="42px" radius="10px" />
        <Skeleton height="42px" radius="10px" />
        <Skeleton height="96px" radius="10px" />
      </div>
    );
  }
  return <ProjectForm {...props} lookups={lookups} />;
}

function ProjectForm({ state, lookups, onCancel, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const canSeeFinancial = can('projects.financial');
  const project = state.project;
  const editing = Boolean(project);
  const initial = state.initial ?? {};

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
      name: project?.name ?? initial.name ?? '',
      category: project?.category ?? initial.category ?? 'custom_software',
      description: project?.description ?? initial.description ?? '',
      status: 'idea',
      priority: project?.priority ?? 'medium',
      clientId: project?.client?.id ?? initial.clientId ?? '',
      opportunityId: project?.opportunity?.id ?? initial.opportunityId ?? '',
      managerEmployeeId: project?.manager?.id ?? '',
      startDate: project?.startDate ?? '',
      estimatedDeliveryDate: project?.estimatedDeliveryDate ?? '',
      actualDeliveryDate: project?.actualDeliveryDate ?? '',
      technologies: project?.technologies ?? [],
      repositoryUrl: project?.repositoryUrl ?? '',
      productionUrl: project?.productionUrl ?? '',
      developmentPrice: project?.developmentPrice
        ? formatNumber(project.developmentPrice, { maximumFractionDigits: 2 })
        : initial.developmentPrice ?? '',
      currencyCode: project?.currencyCode ?? initial.currencyCode ?? lookups.baseCurrency ?? '',
    },
  });

  register('technologies');
  const [clientId, technologies, priceText, currencyCode] = useWatch({
    control,
    name: ['clientId', 'technologies', 'developmentPrice', 'currencyCode'],
  });
  const currency = currencyCode || lookups.baseCurrency || 'COP';
  const parsedPrice = parseMoneyInput(priceText);

  // Opciones (con el valor actual aunque ya no esté en las listas: p. ej. un cliente archivado).
  const withCurrent = (options, current) =>
    current && !options.some((o) => o.value === current.value) ? [...options, current] : options;

  const clientOptions = withCurrent(
    [{ value: '', label: 'Sin cliente (producto propio)' }, ...lookups.clients.map((c) => ({ value: c.id, label: c.tradeName ? `${c.name} (${c.tradeName})` : c.name }))],
    project?.client && { value: project.client.id, label: project.client.name }
  );
  const opportunityOptions = withCurrent(
    [
      { value: '', label: 'Sin oportunidad' },
      ...lookups.wonOpportunities.filter((o) => !clientId || o.clientId === clientId).map((o) => ({ value: o.id, label: o.title })),
    ],
    project?.opportunity && { value: project.opportunity.id, label: project.opportunity.title }
  );
  const managerOptions = withCurrent(
    [{ value: '', label: 'Sin responsable' }, ...lookups.employees.map((e) => ({ value: e.id, label: `${e.fullName} · ${e.position}` }))],
    project?.manager && { value: project.manager.id, label: project.manager.fullName }
  );
  const currencyOptions = [...new Set([...lookups.currencies, currency])].map((code) => ({ value: code, label: code }));

  const toPayload = (values) => {
    const payload = {
      ...Object.fromEntries(FIELDS.map((f) => [f, values[f]])),
      repositoryUrl: withProtocol(values.repositoryUrl),
      productionUrl: withProtocol(values.productionUrl),
    };
    if (canSeeFinancial) {
      payload.developmentPrice = parseMoneyInput(values.developmentPrice) || null;
      payload.currencyCode = values.currencyCode || undefined;
    } else {
      delete payload.developmentPrice;
      delete payload.currencyCode;
    }
    return payload;
  };

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      if (editing) {
        const changes = Object.fromEntries(FIELDS.filter((f) => dirtyFields[f] && f in payload).map((f) => [f, payload[f]]));
        await updateProject(project.id, changes);
        toast.success(`${project.code} se actualizó.`);
      } else {
        const created = await createProject({ ...payload, status: values.status });
        toast.success(`Se creó el proyecto ${created.code}.`, { title: created.name });
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, [...FIELDS, 'status'])) return;
      toast.error(errorMessage(error), { title: 'No se pudo guardar el proyecto' });
    }
  };

  const dateAfterStart = (label) => (value) => {
    const start = getValues('startDate');
    return !value || !start || value >= start || `${label} no puede ser anterior al inicio`;
  };

  return (
    <form className="project-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="project-form__section">
        <h4 className="project-form__title">General</h4>
        <div className="project-form__grid">
          <Input
            label="Nombre"
            icon={FolderKanban}
            required
            data-autofocus
            className="project-form__full"
            placeholder="Ej.: Plataforma de facturación para Andina"
            error={errors.name?.message}
            {...register('name', {
              validate: (value) => (value.trim().length >= 2 && value.trim().length <= 160) || 'El nombre debe tener entre 2 y 160 caracteres',
            })}
          />
          <Select label="Categoría" required options={PROJECT_CATEGORIES} error={errors.category?.message} {...register('category')} />
          <Select
            label="Prioridad"
            options={Object.entries(PROJECT_PRIORITIES).map(([value, { label }]) => ({ value, label }))}
            error={errors.priority?.message}
            {...register('priority')}
          />
          {!editing && (
            <Select
              label="Estado inicial"
              options={STATUS_ORDER.filter((s) => !CLOSED_STATUSES.includes(s)).map((s) => ({ value: s, label: PROJECT_STATUSES[s].label }))}
              hint="Después se cambia desde la ficha, con historial."
              error={errors.status?.message}
              {...register('status')}
            />
          )}
          <Textarea
            label="Descripción"
            rows={3}
            className="project-form__full"
            error={errors.description?.message}
            {...register('description', { maxLength: { value: 2000, message: 'Máximo 2000 caracteres' } })}
          />
        </div>
      </section>

      <section className="project-form__section">
        <h4 className="project-form__title">Origen</h4>
        <div className="project-form__grid">
          <Select
            label="Cliente"
            options={clientOptions}
            disabled={!lookups.available && !project?.client}
            error={errors.clientId?.message}
            {...register('clientId', {
              onChange: (event) => {
                // Una oportunidad de otro cliente deja de aplicar.
                const opportunity = lookups.wonOpportunities.find((o) => o.id === getValues('opportunityId'));
                if (opportunity && opportunity.clientId !== event.target.value) setValue('opportunityId', '', { shouldDirty: true });
              },
            })}
          />
          <Select
            label="Oportunidad ganada"
            options={opportunityOptions}
            hint={clientId ? 'Oportunidades ganadas de este cliente.' : 'Al elegirla se completa el cliente.'}
            error={errors.opportunityId?.message}
            {...register('opportunityId', {
              onChange: (event) => {
                const opportunity = lookups.wonOpportunities.find((o) => o.id === event.target.value);
                if (opportunity && !getValues('clientId')) setValue('clientId', opportunity.clientId, { shouldDirty: true });
              },
            })}
          />
        </div>
      </section>

      <section className="project-form__section">
        <h4 className="project-form__title">Planificación</h4>
        <div className="project-form__grid">
          <Select
            label="Responsable"
            className="project-form__full"
            options={managerOptions}
            hint="Colaborador del equipo que lidera el proyecto."
            error={errors.managerEmployeeId?.message}
            {...register('managerEmployeeId')}
          />
          <Input label="Inicio" type="date" icon={CalendarDays} error={errors.startDate?.message} {...register('startDate')} />
          <Input
            label="Entrega estimada"
            type="date"
            icon={CalendarDays}
            error={errors.estimatedDeliveryDate?.message}
            {...register('estimatedDeliveryDate', { validate: dateAfterStart('La entrega estimada') })}
          />
          {editing && (
            <Input
              label="Entrega real"
              type="date"
              icon={CalendarDays}
              hint="Se registra sola al pasar a Producción."
              error={errors.actualDeliveryDate?.message}
              {...register('actualDeliveryDate', { validate: dateAfterStart('La entrega real') })}
            />
          )}
        </div>
      </section>

      <section className="project-form__section">
        <h4 className="project-form__title">Técnico</h4>
        <div className="project-form__grid">
          <div className="project-form__full">
            <TechnologiesInput value={technologies} onChange={(next) => setValue('technologies', next, { shouldDirty: true })} />
          </div>
          <Input label="Repositorio" icon={GitBranch} placeholder="github.com/nexoon/proyecto" error={errors.repositoryUrl?.message} {...register('repositoryUrl')} />
          <Input label="URL de producción" icon={Globe} placeholder="app.cliente.com" error={errors.productionUrl?.message} {...register('productionUrl')} />
        </div>
      </section>

      <section className="project-form__section">
        <h4 className="project-form__title">Comercial</h4>
        {canSeeFinancial ? (
          <div className="project-form__grid">
            <Input
              label="Precio de desarrollo"
              inputMode="decimal"
              suffix={currency}
              placeholder="0"
              hint={parsedPrice ? `Se guardará como ${formatMoney(parsedPrice, currency)}.` : 'Valor total acordado. Las cuotas se registrarán en Finanzas.'}
              error={errors.developmentPrice?.message}
              {...register('developmentPrice', {
                validate: (value) => {
                  if (!value.trim()) return true;
                  const parsed = parseMoneyInput(value);
                  if (parsed === null) return 'Escribe un valor válido, por ejemplo 25.000.000';
                  return /^\d{1,16}(\.\d{1,2})?$/.test(parsed) || 'Máximo 2 decimales';
                },
              })}
            />
            <Select
              label="Moneda"
              options={currencyOptions}
              disabled={currencyOptions.length < 2}
              error={errors.currencyCode?.message}
              {...register('currencyCode')}
            />
          </div>
        ) : (
          <p className="project-form__locked">
            <Lock aria-hidden="true" />
            El precio solo lo ve y lo modifica quien tiene el permiso de información financiera de proyectos.
          </p>
        )}
      </section>

      {!editing && (
        <p className="project-form__note">
          <Info aria-hidden="true" /> El equipo, las entregas y las versiones se gestionan desde la ficha del proyecto.
        </p>
      )}

      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Crear proyecto'}
        </Button>
      </div>
    </form>
  );
}
