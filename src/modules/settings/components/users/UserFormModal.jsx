import { AtSign, Info, UserRound } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { createUser, updateUser } from '../../../../api/users.api';
import { Alert } from '../../../../components/Alert/Alert';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Form/Input';
import { Modal } from '../../../../components/Modal/Modal';
import { Switch } from '../../../../components/Switch/Switch';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { applyServerErrors } from '../../../../utils/forms';
import './Users.css';

const SUPERADMIN = 'superadmin';

/**
 * Crear o editar un usuario.
 * state: { mode: 'create' } | { mode: 'edit', user }
 * Al crear, `onCreated(result)` recibe { user, temporaryPassword }.
 */
export function UserFormModal({ state, roles, onClose, onCreated, onSaved }) {
  const editing = state?.mode === 'edit';
  return (
    <Modal
      open={Boolean(state)}
      onClose={onClose}
      size="md"
      title={editing ? 'Editar usuario' : 'Nuevo usuario'}
      description={
        editing ? undefined : 'NexCore generará una contraseña temporal que verás una sola vez.'
      }
    >
      {state && (
        <UserForm
          key={state.user?.id ?? 'new'}
          user={state.user}
          roles={roles}
          onCancel={onClose}
          onCreated={onCreated}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}

function UserForm({ user, roles, onCancel, onCreated, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const editing = Boolean(user);
  const iAmSuperadmin = me.roles.some((role) => role.slug === SUPERADMIN);
  const mePermissions = new Set(me.permissions);
  const isSelf = editing && user.id === me.id;
  const targetIsSuperadmin = editing && user.roles.some((role) => role.slug === SUPERADMIN);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    defaultValues: {
      fullName: user?.fullName ?? '',
      username: user?.username ?? '',
      email: user?.email ?? '',
      roleIds: user?.roles.map((role) => role.id) ?? [],
      active: user ? user.status === 'active' : true,
    },
  });

  const selected = useWatch({ control, name: 'roleIds' });
  const active = useWatch({ control, name: 'active' });

  /** Por qué no se puede marcar o desmarcar un rol (o null si se puede). */
  const roleLockReason = (role) => {
    const checked = selected.includes(role.id);
    if (role.slug === SUPERADMIN && !iAmSuperadmin) return 'Solo un superadministrador asigna este rol';
    if (role.slug === SUPERADMIN && isSelf && checked) return 'No puedes quitarte tu propio rol de superadministrador';
    const alreadyHad = user?.roles.some((r) => r.id === role.id);
    if (!iAmSuperadmin && !alreadyHad && role.permissions.some((key) => !mePermissions.has(key))) {
      return 'Incluye permisos que tú no tienes';
    }
    return null;
  };

  const toggleRole = (roleId) => {
    const next = selected.includes(roleId) ? selected.filter((id) => id !== roleId) : [...selected, roleId];
    setValue('roleIds', next, { shouldDirty: true, shouldValidate: true });
  };

  register('roleIds', { validate: (value) => value.length > 0 || 'Asigna al menos un rol' });

  const onSubmit = async (values) => {
    try {
      if (editing) {
        const changes = {};
        if (dirtyFields.fullName) changes.fullName = values.fullName;
        if (dirtyFields.email) changes.email = values.email;
        if (dirtyFields.roleIds) changes.roleIds = values.roleIds;
        if (dirtyFields.active) changes.status = values.active ? 'active' : 'inactive';
        await updateUser(user.id, changes);
        toast.success(`"${values.fullName.trim()}" se actualizó.`);
        onSaved();
      } else {
        const result = await createUser({
          fullName: values.fullName,
          username: values.username,
          email: values.email || undefined,
          roleIds: values.roleIds,
        });
        onCreated(result);
      }
    } catch (error) {
      if (!applyServerErrors(error, setError, ['fullName', 'username', 'email', 'roleIds'])) {
        if (error.status === 409 && error.details?.[0]?.field) {
          setError(error.details[0].field, { type: 'server', message: error.message }, { shouldFocus: true });
          return;
        }
        toast.error(errorMessage(error), { title: 'No se pudo guardar el usuario' });
      }
    }
  };

  const locked = editing && targetIsSuperadmin && !iAmSuperadmin;

  return (
    <form className="settings-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      {locked && (
        <Alert tone="info" title="Solo lectura">
          Solo un superadministrador puede modificar a otro superadministrador.
        </Alert>
      )}

      <div className="settings-form__grid">
        <Input
          label="Nombre completo"
          icon={UserRound}
          required
          disabled={locked}
          error={errors.fullName?.message}
          {...register('fullName', {
            validate: (value) => value.trim().length >= 2 || 'El nombre debe tener al menos 2 caracteres',
          })}
        />
        <Input
          label="Usuario"
          required
          disabled={editing}
          autoCapitalize="none"
          spellCheck={false}
          placeholder="laura.gomez"
          hint={editing ? 'El usuario no cambia después de crearlo.' : 'Letras sin tildes, números, punto, guion o guion bajo.'}
          error={errors.username?.message}
          {...register('username', {
            validate: (value) =>
              editing || /^[a-z0-9._-]{3,50}$/.test(value.trim().toLowerCase()) || 'De 3 a 50 caracteres: letras, números, . _ -',
          })}
        />
        <Input
          label="Correo"
          type="email"
          icon={AtSign}
          className="settings-form__full"
          disabled={locked}
          hint="Opcional. También sirve para iniciar sesión."
          error={errors.email?.message}
          {...register('email')}
        />
      </div>

      <fieldset className="role-picker" disabled={locked}>
        <legend className="role-picker__legend">
          Roles <span className="role-picker__required">*</span>
        </legend>
        <div className="role-picker__grid">
          {roles.map((role) => {
            const checked = selected.includes(role.id);
            const reason = roleLockReason(role);
            return (
              <label
                key={role.id}
                className={[
                  'role-picker__option',
                  checked && 'role-picker__option--checked',
                  reason && 'role-picker__option--locked',
                ]
                  .filter(Boolean)
                  .join(' ')}
                title={reason ?? undefined}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={Boolean(reason)}
                  onChange={() => toggleRole(role.id)}
                />
                <span className="role-picker__text">
                  <span className="role-picker__name">
                    {role.name}
                    {!role.isSystem && <span className="role-picker__custom">Personalizado</span>}
                  </span>
                  <span className="role-picker__meta">
                    {reason ?? `${role.permissions.length} permisos`}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        {errors.roleIds && <p className="field__error">{errors.roleIds.message}</p>}
      </fieldset>

      {editing && (
        <div className="user-status">
          <div>
            <p className="user-status__title">Usuario activo</p>
            <p className="user-status__hint">
              {isSelf
                ? 'No puedes desactivar tu propio usuario.'
                : 'Al desactivarlo se cierran sus sesiones y no podrá ingresar.'}
            </p>
          </div>
          <Switch
            checked={active}
            disabled={isSelf || locked}
            label="Usuario activo"
            onChange={(next) => setValue('active', next, { shouldDirty: true })}
          />
        </div>
      )}

      {!editing && (
        <p className="user-form__note">
          <Info aria-hidden="true" /> La persona deberá cambiar la contraseña temporal en su primer ingreso.
        </p>
      )}

      <div className="settings-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        {!locked && (
          <Button type="submit" loading={isSubmitting}>
            {editing ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        )}
      </div>
    </form>
  );
}
