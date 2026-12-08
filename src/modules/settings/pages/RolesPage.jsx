import { ChevronRight, Plus, ShieldCheck, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deleteRole, listPermissionCatalog, listRoles } from '../../../api/roles.api';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { LoadError, LoadingCards } from '../components/LoadState';
import { RoleEditor } from '../components/roles/RoleEditor';
import '../components/roles/Roles.css';
import './SettingsLayout.css';

const NEW = 'new';

/** Pestaña Roles: roles base y personalizados, y los permisos de cada uno. */
export function RolesPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const canManage = can('roles.manage');
  const iAmSuperadmin = me.roles.some((role) => role.slug === 'superadmin');
  const myPermissions = useMemo(() => new Set(me.permissions), [me.permissions]);

  const [state, setState] = useState({ loading: true, error: null, roles: [], catalog: [] });
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const [editorKey, setEditorKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [pendingSelection, setPendingSelection] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const editorRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([listRoles(), listPermissionCatalog()])
      .then(([roles, catalog]) => {
        if (!active) return;
        setState({ loading: false, error: null, roles, catalog });
        setSelectedId((current) =>
          current === NEW || roles.some((role) => role.id === current) ? current : (roles[0]?.id ?? null)
        );
      })
      .catch((error) => {
        if (active) setState({ loading: false, error, roles: [], catalog: [] });
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  const openEditor = useCallback((id) => {
    setSelectedId(id);
    setDirty(false);
    setEditorKey((key) => key + 1);
    // En móvil el editor queda debajo de la lista: lo traemos a la vista.
    if (window.matchMedia('(max-width: 960px)').matches) {
      window.requestAnimationFrame(() => editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, []);

  /** Cambiar de rol con cambios sin guardar pide confirmación. */
  const select = (id) => {
    if (id === selectedId) return;
    if (dirty) setPendingSelection(id);
    else openEditor(id);
  };

  const systemRoles = state.roles.filter((role) => role.isSystem);
  const customRoles = state.roles.filter((role) => !role.isSystem);
  const selectedRole = state.roles.find((role) => role.id === selectedId) ?? null;

  const confirmDelete = async () => {
    try {
      await deleteRole(deleteTarget.id);
      toast.success(`El rol "${deleteTarget.name}" se eliminó.`);
      setDeleteTarget(null);
      setDirty(false);
      setSelectedId(state.roles[0]?.id ?? null);
      reload();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo eliminar el rol' });
    }
  };

  if (state.loading) return <LoadingCards count={1} />;
  if (state.error) return <LoadError error={state.error} onRetry={reload} />;

  const renderItem = (role, index) => (
    <li key={role.id} style={{ '--i': index }}>
      <button
        type="button"
        className={['role-list__item', role.id === selectedId && 'role-list__item--active'].filter(Boolean).join(' ')}
        aria-current={role.id === selectedId ? 'true' : undefined}
        onClick={() => select(role.id)}
      >
        <span className="role-list__text">
          <span className="role-list__name">{role.name}</span>
          <span className="role-list__meta">
            <Users aria-hidden="true" />
            {role.usersCount}
            <span aria-hidden="true">·</span>
            {role.slug === 'superadmin' ? 'Acceso total' : `${role.permissions.length} ${role.permissions.length === 1 ? 'permiso' : 'permisos'}`}
          </span>
        </span>
        <ChevronRight className="role-list__chevron" aria-hidden="true" />
      </button>
    </li>
  );

  return (
    <div className="roles">
      <Card
        className="roles__list"
        title="Roles"
        subtitle="Conjuntos de permisos."
        flush
        actions={
          canManage && (
            <Button size="sm" icon={Plus} onClick={() => select(NEW)} disabled={selectedId === NEW}>
              Nuevo rol
            </Button>
          )
        }
      >
        <nav className="role-list" aria-label="Lista de roles">
          <p className="role-list__group">
            Base del sistema <Badge tone="primary">{systemRoles.length}</Badge>
          </p>
          <ul className="role-list__items">{systemRoles.map(renderItem)}</ul>

          <p className="role-list__group">
            Personalizados <Badge>{customRoles.length}</Badge>
          </p>
          {customRoles.length > 0 ? (
            <ul className="role-list__items">{customRoles.map((role, i) => renderItem(role, systemRoles.length + i))}</ul>
          ) : (
            <p className="role-list__empty">
              {canManage
                ? 'Aún no hay roles personalizados. Crea uno si los roles base no se ajustan a tu equipo.'
                : 'Aún no hay roles personalizados.'}
            </p>
          )}
        </nav>
      </Card>

      <div className="roles__editor" ref={editorRef}>
        {selectedId === NEW || selectedRole ? (
          <Card key={`${selectedId}-${editorKey}`} className="roles__editor-card">
            {selectedRole?.slug === 'superadmin' ? (
              <SuperadminInfo role={selectedRole} />
            ) : (
              <RoleEditor
                role={selectedId === NEW ? null : selectedRole}
                catalog={state.catalog}
                canManage={canManage}
                iAmSuperadmin={iAmSuperadmin}
                myPermissions={myPermissions}
                onDirtyChange={setDirty}
                onSaved={(saved) => {
                  setDirty(false);
                  setSelectedId(saved.id);
                  setEditorKey((key) => key + 1);
                  reload();
                }}
                onCancel={() => (selectedId === NEW ? openEditor(state.roles[0]?.id ?? null) : openEditor(selectedId))}
                onDelete={setDeleteTarget}
              />
            )}
          </Card>
        ) : null}
      </div>

      <ConfirmDialog
        open={Boolean(pendingSelection)}
        title="¿Descartar los cambios?"
        message="Tienes cambios sin guardar en este rol. Si continúas, se perderán."
        confirmLabel="Descartar"
        tone="danger"
        onConfirm={() => {
          openEditor(pendingSelection);
          setPendingSelection(null);
        }}
        onClose={() => setPendingSelection(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar el rol?"
        message={
          deleteTarget
            ? `Se eliminará "${deleteTarget.name}". Queda registrado en la auditoría, pero el rol no se puede recuperar.`
            : ''
        }
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/** El superadministrador no tiene una lista de permisos: los tiene todos. */
function SuperadminInfo({ role }) {
  return (
    <div className="role-editor">
      <header className="role-editor__header">
        <span className="role-editor__badge-icon role-editor__badge-icon--glow" aria-hidden="true">
          <ShieldCheck />
        </span>
        <div className="role-editor__heading">
          <h3 className="role-editor__title">{role.name}</h3>
          <p className="role-editor__subtitle">
            {role.usersCount} {role.usersCount === 1 ? 'usuario' : 'usuarios'} con este rol
          </p>
        </div>
        <Badge tone="primary">Base</Badge>
      </header>
      <p className="role-editor__total">
        Tiene <strong>acceso total</strong> a NexCore, incluidos los permisos que se agreguen en el futuro. Entre los
        roles base, es el único que modifica los datos de la empresa, administra roles y anula operaciones financieras.
      </p>
      <p className="role-editor__hint">
        Por seguridad no se edita, y siempre debe quedar al menos un superadministrador activo.
      </p>
    </div>
  );
}
