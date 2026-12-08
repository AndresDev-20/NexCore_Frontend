import { AtSign, Briefcase, CalendarDays, Lock, Phone, UserRound } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createEmployee, updateEmployee } from '../../../api/employees.api';
import { listUsers } from '../../../api/users.api';
import { Button } from '../../../components/Button/Button';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Textarea } from '../../../components/Form/Textarea';
import { Modal } from '../../../components/Modal/Modal';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatMoney, formatNumber } from '../../../utils/format';
import { applyServerErrors } from '../../../utils/forms';
import { parseMoneyInput } from '../../../utils/money-input';
import { DOCUMENT_TYPES, EMPLOYMENT_TYPES } from '../employee-labels';
import '../Team.css';

const FIELDS = [
  'fullName', 'position', 'employmentType', 'hireDate', 'documentType', 'documentNumber',
  'email', 'phone', 'hourlyCost', 'userId', 'notes', 'endDate',
];

/**
 * Crear o editar un colaborador.
 * state: { mode: 'create' } | { mode: 'edit', employee }
 */
export function EmployeeFormModal({ state, onClose, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="lg"
      title={editing ? 'Editar colaborador' : 'Nuevo colaborador'}
      description={editing ? undefined : 'Registra a una persona que trabaja con Nexoon.'}
    >
      {state && (
        <EmployeeForm key={state.employee?.id ?? 'new'} employee={state.employee} onCancel={onClose} onSaved={onSaved} />
      )}
    </Modal>
  );
}

/** Valor guardado → texto del campo de costo ("50000.00" → "50.000"). */
function costToInput(value) {
  return value ? formatNumber(value, { maximumFractionDigits: 2 }) : '';
}

function EmployeeForm({ employee, onCancel, onSaved }) {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const editing = Boolean(employee);
  const canSeeCosts = can('team.costs');
  const canListUsers = can('users.read');
  const currency = employee?.costCurrency ?? me.company?.baseCurrency ?? 'COP';
  const [users, setUsers] = useState(null);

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
      fullName: employee?.fullName ?? '',
      position: employee?.position ?? '',
      employmentType: employee?.employmentType ?? 'employee',
      hireDate: employee?.hireDate ?? todayIn(me.company?.timezone),
      documentType: employee?.documentType ?? '',
      documentNumber: employee?.documentNumber ?? '',
      email: employee?.email ?? '',
      phone: employee?.phone ?? '',
      hourlyCost: costToInput(employee?.hourlyCost),
      userId: employee?.user?.id ?? '',
      notes: employee?.notes ?? '',
      active: employee ? employee.status === 'active' : true,
      endDate: employee?.endDate ?? '',
    },
  });

  const active = useWatch({ control, name: 'active' });
  const costText = useWatch({ control, name: 'hourlyCost' });
  const parsedCost = parseMoneyInput(costText);

  useEffect(() => {
    if (!canListUsers) return;
    let current = true;
    listUsers({ limit: 100, sort: 'fullName' })
      .then(({ rows }) => {
        if (current) setUsers(rows);
      })
      .catch(() => {
        if (current) setUsers([]);
      });
    return () => {
      current = false;
    };
  }, [canListUsers]);

  const userOptions = [
    { value: '', label: 'Sin usuario (no ingresa a NexCore)' },
    ...(users ?? []).map((user) => ({
      value: user.id,
      label: `${user.fullName} (@${user.username})${user.status === 'active' ? '' : ' · inactivo'}`,
    })),
  ];
  // Si el usuario vinculado no viene en la lista (más de 100), se conserva.
  if (employee?.user && users && !users.some((user) => user.id === employee.user.id)) {
    userOptions.push({ value: employee.user.id, label: `${employee.user.fullName} (@${employee.user.username})` });
  }

  const toPayload = (values) => {
    const payload = {
      fullName: values.fullName,
      position: values.position,
      employmentType: values.employmentType,
      hireDate: values.hireDate,
      documentType: values.documentType || null,
      documentNumber: values.documentNumber || null,
      email: values.email || null,
      phone: values.phone || null,
      notes: values.notes || null,
    };
    if (canSeeCosts) payload.hourlyCost = parseMoneyInput(values.hourlyCost) || null;
    if (canListUsers) payload.userId = values.userId || null;
    if (editing) {
      payload.status = values.active ? 'active' : 'inactive';
      payload.endDate = values.active ? null : values.endDate || null;
    }
    return payload;
  };

  const onSubmit = async (values) => {
    try {
      const payload = toPayload(values);
      if (editing) {
        const changes = {};
        for (const field of FIELDS) {
          if (dirtyFields[field] && field in payload) changes[field] = payload[field];
        }
        if (dirtyFields.active) {
          changes.status = payload.status;
          if (values.active) delete changes.endDate;
        }
        await updateEmployee(employee.id, changes);
        toast.success(`"${values.fullName.trim()}" se actualizó.`);
      } else {
        const saved = await createEmployee(payload);
        toast.success(`"${saved.fullName}" se agregó al equipo.`);
      }
      onSaved();
    } catch (error) {
      if (applyServerErrors(error, setError, FIELDS)) return;
      if (error.status === 409 && error.details?.[0]?.field) {
        setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el colaborador' });
    }
  };

  const costHint = () => {
    if (!costText) return 'Opcional. Sirve para calcular el costo de las horas en los proyectos.';
    if (parsedCost === null) return undefined;
    return `Se guardará como ${formatMoney(parsedCost, currency)} por hora.`;
  };

  return (
    <form className="employee-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <section className="employee-form__section">
        <h4 className="employee-form__title">Datos laborales</h4>
        <div className="employee-form__grid">
          <Input
            label="Nombre completo"
            icon={UserRound}
            required
            data-autofocus
            error={errors.fullName?.message}
            {...register('fullName', {
              validate: (value) => {
                const length = value.trim().length;
                return (length >= 2 && length <= 120) || 'El nombre debe tener entre 2 y 120 caracteres';
              },
            })}
          />
          <Input
            label="Cargo"
            icon={Briefcase}
            required
            placeholder="Ej.: Desarrollador backend"
            error={errors.position?.message}
            {...register('position', {
              validate: (value) => {
                const length = value.trim().length;
                return (length >= 2 && length <= 100) || 'El cargo debe tener entre 2 y 100 caracteres';
              },
            })}
          />
          <Select
            label="Vinculación"
            required
            options={EMPLOYMENT_TYPES}
            error={errors.employmentType?.message}
            {...register('employmentType')}
          />
          <Input
            label="Fecha de ingreso"
            type="date"
            icon={CalendarDays}
            required
            error={errors.hireDate?.message}
            {...register('hireDate', { required: 'Indica la fecha de ingreso' })}
          />
        </div>
      </section>

      <section className="employee-form__section">
        <h4 className="employee-form__title">Identificación y contacto</h4>
        <div className="employee-form__grid">
          <Select
            label="Tipo de documento"
            options={[{ value: '', label: 'Sin documento' }, ...DOCUMENT_TYPES]}
            error={errors.documentType?.message}
            {...register('documentType', {
              validate: (value) => Boolean(value) || !getValues('documentNumber').trim() || 'Elige el tipo de documento',
            })}
          />
          <Input
            label="Número de documento"
            error={errors.documentNumber?.message}
            {...register('documentNumber', {
              validate: (value) => {
                const clean = value.replace(/[\s.]/g, '');
                if (!clean) return !getValues('documentType') || 'Escribe el número de documento';
                return /^[0-9A-Za-z-]{3,40}$/.test(clean) || 'Solo números, letras y guiones (3 a 40)';
              },
            })}
          />
          <Input label="Correo" type="email" icon={AtSign} error={errors.email?.message} {...register('email')} />
          <Input label="Teléfono" type="tel" icon={Phone} error={errors.phone?.message} {...register('phone')} />
        </div>
      </section>

      <section className="employee-form__section">
        <h4 className="employee-form__title">Costo y acceso</h4>
        <div className="employee-form__grid">
          {canSeeCosts ? (
            <Input
              label="Costo por hora"
              inputMode="decimal"
              suffix={currency}
              placeholder="0"
              hint={costHint()}
              error={errors.hourlyCost?.message}
              {...register('hourlyCost', {
                validate: (value) => {
                  if (!value.trim()) return true;
                  const parsed = parseMoneyInput(value);
                  if (parsed === null) return 'Escribe un valor válido, por ejemplo 50.000 o 50.000,50';
                  return /^\d{1,16}(\.\d{1,2})?$/.test(parsed) || 'Máximo 2 decimales';
                },
              })}
            />
          ) : (
            <p className="employee-form__locked">
              <Lock aria-hidden="true" />
              El costo por hora solo lo ve y lo modifica quien tiene el permiso de costos del equipo.
            </p>
          )}

          {canListUsers ? (
            <Select
              label="Usuario de NexCore"
              hint="Vincúlalo si esta persona ingresa al sistema. Un usuario solo puede estar vinculado a un colaborador."
              options={users ? userOptions : [{ value: getValues('userId'), label: 'Cargando usuarios…' }]}
              disabled={!users}
              error={errors.userId?.message}
              {...register('userId')}
            />
          ) : (
            <p className="employee-form__locked">
              <Lock aria-hidden="true" />
              {employee?.user
                ? `Vinculado a @${employee.user.username}. Para cambiarlo necesitas el permiso de ver usuarios.`
                : 'Para vincular un usuario de NexCore necesitas el permiso de ver usuarios.'}
            </p>
          )}

          <Textarea
            label="Notas"
            rows={2}
            className="employee-form__full"
            error={errors.notes?.message}
            {...register('notes', { maxLength: { value: 500, message: 'Máximo 500 caracteres' } })}
          />
        </div>
      </section>

      {editing && (
        <div className="employee-form__status">
          <div className="employee-status">
            <div>
              <p className="employee-status__title">Colaborador activo</p>
              <p className="employee-status__hint">
                Al marcarlo como retirado se conserva su historial; no se borra.
              </p>
            </div>
            <Switch
              checked={active}
              label="Colaborador activo"
              onChange={(next) => setValue('active', next, { shouldDirty: true })}
            />
          </div>
          {!active && (
            <Input
              label="Fecha de retiro"
              type="date"
              className="employee-form__end-date"
              hint="Si la dejas vacía, se usa la fecha de hoy."
              error={errors.endDate?.message}
              {...register('endDate', {
                validate: (value) =>
                  !value || value >= getValues('hireDate') || 'No puede ser anterior a la fecha de ingreso',
              })}
            />
          )}
        </div>
      )}

      <div className="employee-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={editing && !isDirty}>
          {editing ? 'Guardar cambios' : 'Agregar colaborador'}
        </Button>
      </div>
    </form>
  );
}
