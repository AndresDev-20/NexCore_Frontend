import { Lock, Search, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { createRole, updateRole } from '../../../../api/roles.api';
import { Alert } from '../../../../components/Alert/Alert';
import { Badge } from '../../../../components/Badge/Badge';
import { Button } from '../../../../components/Button/Button';
import { Input } from '../../../../components/Form/Input';
import { Textarea } from '../../../../components/Form/Textarea';
import { useToast } from '../../../../hooks/useToast';
import { errorMessage } from '../../../../utils/errors';
import { applyServerErrors } from '../../../../utils/forms';
import { MODULE_ORDER, SENSITIVE_PERMISSIONS, moduleInfo } from './permission-labels';
import './Roles.css';

const LOCK_REASON = 'No tienes este permiso: no puedes otorgarlo ni quitarlo';

function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Editor de un rol: nombre, descripción y permisos agrupados por módulo.
 *
 * role: el rol a editar, o null para crear uno nuevo.
 * catalog: [{ module, permissions: [{ key, description }] }]
 * Reglas visibles (las mismas que valida el backend):
 *  - los roles base del sistema son de solo lectura;
 *  - sin `roles.manage` todo es de solo lectura;
 *  - nadie (salvo el superadministrador) otorga ni quita permisos que no tiene.
 */
export function RoleEditor({
  role,
  catalog,
  canManage,
  iAmSuperadmin,
  myPermissions,
  onSaved,
  onCancel,
  onDelete,
  onDirtyChange,
}) {
  const toast = useToast();
  const creating = !role;
  const readOnly = !canManage || Boolean(role?.isSystem);
  const [query, setQuery] = useState('');

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    setFocus,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm({
    defaultValues: {
      name: role?.name ?? '',
      description: role?.description ?? '',
      permissions: role?.permissions ?? [],
    },
  });

  useEffect(() => {
    if (creating) setFocus('name');
  }, [creating, setFocus]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  register('permissions', { validate: (value) => value.length > 0 || 'Elige al menos un permiso' });
  const selected = useWatch({ control, name: 'permissions' });
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const isLocked = (key) => !iAmSuperadmin && !myPermissions.has(key);

  const modules = useMemo(() => {
    const byKey = new Map(catalog.map((group) => [group.module, group.permissions]));
    const ordered = [
      ...MODULE_ORDER.filter((key) => byKey.has(key)),
      ...[...byKey.keys()].filter((key) => !MODULE_ORDER.includes(key)),
    ];
    return ordered.map((key) => ({ key, ...moduleInfo(key), permissions: byKey.get(key) }));
  }, [catalog]);

  const total = useMemo(() => modules.reduce((sum, group) => sum + group.permissions.length, 0), [modules]);

  const visibleModules = useMemo(() => {
    const term = normalize(query.trim());
    if (!term) return modules;
    return modules
      .map((group) =>
        normalize(group.label).includes(term)
          ? group
          : {
              ...group,
              permissions: group.permissions.filter(
                (p) => normalize(p.key).includes(term) || normalize(p.description ?? '').includes(term)
              ),
            }
      )
      .filter((group) => group.permissions.length > 0);
  }, [modules, query]);

  const setPermissions = (next) => {
    setValue('permissions', next, { shouldDirty: true });
    if (next.length > 0) clearErrors('permissions');
  };

  const toggle = (key) => {
    if (readOnly || isLocked(key)) return;
    setPermissions(selectedSet.has(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  };

  const toggleModule = (group) => {
    const editable = group.permissions.map((p) => p.key).filter((key) => !isLocked(key));
    if (readOnly || editable.length === 0) return;
    const allOn = editable.every((key) => selectedSet.has(key));
    const next = allOn
      ? selected.filter((key) => !editable.includes(key))
      : [...new Set([...selected, ...editable])];
    setPermissions(next);
  };

  const onSubmit = async (values) => {
    try {
      let saved;
      if (creating) {
        saved = await createRole({
          name: values.name,
          description: values.description || null,
          permissions: values.permissions,
        });
        toast.success(`El rol "${saved.name}" se creó.`);
      } else {
        const changes = {};
        if (dirtyFields.name) changes.name = values.name;
        if (dirtyFields.description) changes.description = values.description || null;
        if (dirtyFields.permissions) changes.permissions = values.permissions;
        saved = await updateRole(role.id, changes);
        toast.success(`El rol "${saved.name}" se actualizó.`);
      }
      onSaved(saved);
    } catch (error) {
      if (applyServerErrors(error, setError, ['name', 'description', 'permissions'])) return;
      if (error.status === 409 && error.details?.[0]?.field === 'name') {
        setError('name', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error), { title: 'No se pudo guardar el rol' });
    }
  };

  const deleteBlocked = role && role.usersCount > 0;

  return (
    <form className="role-editor" onSubmit={handleSubmit(onSubmit)} noValidate>
      <header className="role-editor__header">
        <span className="role-editor__badge-icon" aria-hidden="true">
          <ShieldCheck />
        </span>
        <div className="role-editor__heading">
          <h3 className="role-editor__title">{creating ? 'Nuevo rol' : role.name}</h3>
          <p className="role-editor__subtitle">
            {creating
              ? 'Define qué puede ver y hacer quien tenga este rol.'
              : `${role.usersCount} ${role.usersCount === 1 ? 'usuario' : 'usuarios'} con este rol`}
          </p>
        </div>
        {role && (role.isSystem ? <Badge tone="primary">Base</Badge> : <Badge>Personalizado</Badge>)}
      </header>

      {role?.isSystem && (
        <Alert tone="info" title="Rol base del sistema">
          Los roles base no se modifican para que siempre exista una configuración conocida. Si necesitas otra
          combinación, crea un rol personalizado.
        </Alert>
      )}
      {!canManage && !role?.isSystem && (
        <Alert tone="info" title="Solo lectura">
          Necesitas el permiso para administrar roles para hacer cambios.
        </Alert>
      )}

      <div className="settings-form__grid">
        <Input
          label="Nombre"
          required
          disabled={readOnly}
          placeholder="Ej.: Soporte técnico"
          error={errors.name?.message}
          {...register('name', {
            validate: (value) => {
              const length = value.trim().length;
              return (length >= 2 && length <= 80) || 'El nombre debe tener entre 2 y 80 caracteres';
            },
          })}
        />
        <Textarea
          label="Descripción"
          rows={2}
          disabled={readOnly}
          className="settings-form__full"
          placeholder="Para qué sirve este rol"
          error={errors.description?.message}
          {...register('description', {
            maxLength: { value: 255, message: 'Máximo 255 caracteres' },
          })}
        />
      </div>

      <section className="perm-board" aria-labelledby="perm-board-title">
        <div className="perm-board__toolbar">
          <div className="perm-board__heading">
            <h4 id="perm-board-title" className="perm-board__title">
              Permisos <span className="role-picker__required">*</span>
            </h4>
            <span className="perm-board__counter" aria-live="polite">
              <strong key={selected.length}>{selected.length}</strong> de {total}
            </span>
          </div>
          <Input
            icon={Search}
            placeholder="Buscar permiso"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar permiso"
            className="perm-board__search"
          />
        </div>

        <p className="perm-board__legend">
          <span className="perm-board__legend-item">
            <ShieldAlert aria-hidden="true" /> Sensible: da acceso a dinero o a la seguridad
          </span>
          {!readOnly && !iAmSuperadmin && (
            <span className="perm-board__legend-item">
              <Lock aria-hidden="true" /> No lo tienes: no puedes otorgarlo ni quitarlo
            </span>
          )}
        </p>

        {errors.permissions && <p className="field__error">{errors.permissions.message}</p>}

        {visibleModules.length === 0 ? (
          <p className="perm-board__empty">Ningún permiso coincide con “{query}”.</p>
        ) : (
          <div className="perm-board__grid">
            {visibleModules.map((group, index) => {
              const keys = group.permissions.map((p) => p.key);
              const count = keys.filter((key) => selectedSet.has(key)).length;
              const editable = keys.filter((key) => !isLocked(key));
              const all = count === keys.length;
              const Icon = group.icon;
              return (
                <fieldset
                  key={group.key}
                  className={['perm-module', count > 0 && 'perm-module--active'].filter(Boolean).join(' ')}
                  style={{ '--i': index }}
                  disabled={readOnly}
                >
                  <legend className="perm-module__legend">
                    <label className="perm-module__head">
                      <input
                        type="checkbox"
                        checked={count > 0 && all}
                        ref={(node) => {
                          if (node) node.indeterminate = count > 0 && !all;
                        }}
                        disabled={readOnly || editable.length === 0}
                        onChange={() => toggleModule(group)}
                        aria-label={`Todos los permisos de ${group.label}`}
                      />
                      <Icon className="perm-module__icon" aria-hidden="true" />
                      <span className="perm-module__name">{group.label}</span>
                      <span className="perm-module__count">
                        {count}/{keys.length}
                      </span>
                    </label>
                  </legend>

                  <ul className="perm-module__list">
                    {group.permissions.map((permission) => {
                      const checked = selectedSet.has(permission.key);
                      const locked = !readOnly && isLocked(permission.key);
                      const sensitive = SENSITIVE_PERMISSIONS.has(permission.key);
                      return (
                        <li key={permission.key}>
                          <label
                            className={[
                              'perm-item',
                              checked && 'perm-item--checked',
                              locked && 'perm-item--locked',
                              sensitive && 'perm-item--sensitive',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            title={locked ? LOCK_REASON : undefined}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={readOnly || locked}
                              onChange={() => toggle(permission.key)}
                            />
                            <span className="perm-item__text">
                              <span className="perm-item__description">
                                {permission.description ?? permission.key}
                                {sensitive && <ShieldAlert className="perm-item__flag" aria-label="Sensible" />}
                                {locked && <Lock className="perm-item__flag perm-item__flag--lock" aria-label="Bloqueado" />}
                              </span>
                              <code className="perm-item__key">{permission.key}</code>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>
              );
            })}
          </div>
        )}
      </section>

      <footer className="role-editor__footer">
        {role && !role.isSystem && canManage && (
          <div className="role-editor__danger">
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              className="role-editor__delete"
              disabled={deleteBlocked}
              onClick={() => onDelete(role)}
            >
              Eliminar rol
            </Button>
            {deleteBlocked && (
              <span className="role-editor__hint">Para eliminarlo, primero quítalo a sus usuarios.</span>
            )}
          </div>
        )}
        {!readOnly && (
          <div className="role-editor__actions">
            <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
              {creating ? 'Cancelar' : 'Descartar'}
            </Button>
            <Button type="submit" loading={isSubmitting} disabled={!creating && !isDirty}>
              {creating ? 'Crear rol' : 'Guardar cambios'}
            </Button>
          </div>
        )}
      </footer>
    </form>
  );
}
