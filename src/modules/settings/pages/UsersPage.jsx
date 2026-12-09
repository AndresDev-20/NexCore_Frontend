import { KeyRound, Pencil, Search, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listRoles } from '../../../api/roles.api';
import { listUsers, resetUserPassword } from '../../../api/users.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { DataTable } from '../../../components/DataTable/DataTable';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { useAuth } from '../../../hooks/useAuth';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { useToast } from '../../../hooks/useToast';
import { errorMessage } from '../../../utils/errors';
import { formatDateTime } from '../../../utils/format';
import { TemporaryPasswordModal } from '../components/users/TemporaryPasswordModal';
import { UserFormModal } from '../components/users/UserFormModal';
import '../components/users/Users.css';
import './SettingsLayout.css';
import { FilterBar } from '../../../components/FilterPanel/FilterPanel';

const PAGE_SIZE = 15;

/** Pestaña Usuarios: quién puede entrar a NexCore y con qué roles. */
export function UsersPage() {
  const { user: me, can } = useAuth();
  const toast = useToast();
  const canCreate = can('users.create');
  const canUpdate = can('users.update');
  const iAmSuperadmin = me.roles.some((role) => role.slug === 'superadmin');

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim());
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [result, setResult] = useState({ rows: [], meta: null, loading: true });
  const [roles, setRoles] = useState([]);

  const [formState, setFormState] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [passwordResult, setPasswordResult] = useState(null);

  useEffect(() => {
    listRoles()
      .then(setRoles)
      .catch((error) => toast.error(errorMessage(error), { title: 'No se pudieron cargar los roles' }));
  }, [toast]);

  useEffect(() => {
    let active = true;
    const params = { page, limit: PAGE_SIZE, sort: 'fullName' };
    if (debouncedSearch) params.search = debouncedSearch;
    if (role) params.role = role;
    if (status) params.status = status;

    listUsers(params)
      .then(({ rows, meta }) => {
        if (active) setResult({ rows, meta, loading: false });
      })
      .catch((error) => {
        if (!active) return;
        setResult({ rows: [], meta: null, loading: false });
        toast.error(errorMessage(error), { title: 'No se pudieron cargar los usuarios' });
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch, role, status, page, refreshKey, toast]);

  const refresh = () => setRefreshKey((key) => key + 1);
  const changeFilter = (setter) => (event) => {
    setPage(1);
    setter(event.target.value);
  };

  const canManageTarget = (target) =>
    canUpdate && (iAmSuperadmin || !target.roles.some((r) => r.slug === 'superadmin'));

  const confirmReset = async () => {
    try {
      const data = await resetUserPassword(resetTarget.id);
      setResetTarget(null);
      setPasswordResult({ ...data, reason: 'reset' });
      refresh();
    } catch (error) {
      toast.error(errorMessage(error), { title: 'No se pudo restablecer la contraseña' });
    }
  };

  const columns = [
    {
      key: 'fullName',
      header: 'Usuario',
      render: (user) => (
        <span className="user-cell">
          <Avatar name={user.fullName} size="sm" muted={user.status !== 'active'} />
          <span className="user-cell__text">
            <span className="user-cell__name">
              {user.fullName}
              {user.id === me.id && <span className="user-cell__you">Tú</span>}
            </span>
            <span className="user-cell__meta">@{user.username}{user.email ? ` · ${user.email}` : ''}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (user) => (
        <span className="user-cell__roles">
          {user.roles.map((r) => (
            <Badge key={r.id} tone={r.slug === 'superadmin' ? 'primary' : 'neutral'}>
              {r.name}
            </Badge>
          ))}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (user) => (
        <span className="user-cell__roles">
          {user.status === 'active' ? <Badge tone="success" dot>Activo</Badge> : <Badge dot>Inactivo</Badge>}
          {user.isLocked && <Badge tone="danger">Bloqueado</Badge>}
          {user.mustChangePassword && user.status === 'active' && <Badge tone="warning">Clave temporal</Badge>}
        </span>
      ),
    },
    {
      key: 'lastLoginAt',
      header: 'Último ingreso',
      render: (user) => (user.lastLoginAt ? formatDateTime(user.lastLoginAt) : <span className="user-cell__never">Nunca</span>),
    },
  ];

  if (canUpdate) {
    columns.push({
      key: 'actions',
      header: '',
      align: 'right',
      render: (user) =>
        canManageTarget(user) ? (
          <span className="user-cell__actions">
            <Button
              variant="ghost"
              size="sm"
              icon={Pencil}
              iconOnly
              title="Editar"
              aria-label={`Editar a ${user.fullName}`}
              onClick={(event) => {
                event.stopPropagation();
                setFormState({ mode: 'edit', user });
              }}
            />
            {user.id !== me.id && (
              <Button
                variant="ghost"
                size="sm"
                icon={KeyRound}
                iconOnly
                title="Restablecer contraseña"
                aria-label={`Restablecer la contraseña de ${user.fullName}`}
                onClick={(event) => {
                  event.stopPropagation();
                  setResetTarget(user);
                }}
              />
            )}
          </span>
        ) : null,
    });
  }

  const hasFilters = Boolean(debouncedSearch || role || status);

  return (
    <Card
      title="Usuarios"
      subtitle="Personas que pueden ingresar a NexCore y los roles que definen qué pueden hacer."
      flush
      actions={
        canCreate && (
          <Button size="sm" icon={UserPlus} onClick={() => setFormState({ mode: 'create' })} disabled={roles.length === 0}>
            Nuevo usuario
          </Button>
        )
      }
    >
      <FilterBar className="user-filters" activeCount={[role, status].filter(Boolean).length}>
        <Input
          icon={Search}
          placeholder="Buscar por nombre, usuario o correo"
          value={search}
          onChange={(event) => {
            setPage(1);
            setSearch(event.target.value);
          }}
          aria-label="Buscar usuarios"
        />
        <Select
          aria-label="Filtrar por rol"
          value={role}
          onChange={changeFilter(setRole)}
          options={[{ value: '', label: 'Todos los roles' }, ...roles.map((r) => ({ value: r.slug, label: r.name }))]}
        />
        <Select
          aria-label="Filtrar por estado"
          value={status}
          onChange={changeFilter(setStatus)}
          options={[
            { value: '', label: 'Todos los estados' },
            { value: 'active', label: 'Activos' },
            { value: 'inactive', label: 'Inactivos' },
          ]}
        />
      </FilterBar>

      <DataTable
        caption="Usuarios de NexCore"
        columns={columns}
        rows={result.rows}
        loading={result.loading}
        skeletonRows={5}
        pagination={result.meta}
        onPageChange={setPage}
        onRowClick={canUpdate ? (user) => canManageTarget(user) && setFormState({ mode: 'edit', user }) : undefined}
        empty={{
          icon: Users,
          title: hasFilters ? 'No hay usuarios con esos filtros' : 'Aún no hay usuarios',
          description: hasFilters ? 'Cambia o limpia los filtros.' : undefined,
        }}
      />

      <UserFormModal
        state={formState}
        roles={roles}
        onClose={() => setFormState(null)}
        onCreated={(data) => {
          setFormState(null);
          setPasswordResult({ ...data, reason: 'created' });
          refresh();
        }}
        onSaved={() => {
          setFormState(null);
          refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(resetTarget)}
        title="¿Restablecer la contraseña?"
        message={
          resetTarget
            ? `Se generará una contraseña temporal para ${resetTarget.fullName}. Su contraseña actual dejará de funcionar y se cerrarán sus sesiones abiertas.`
            : ''
        }
        confirmLabel="Restablecer"
        tone="danger"
        onConfirm={confirmReset}
        onClose={() => setResetTarget(null)}
      />

      <TemporaryPasswordModal result={passwordResult} onClose={() => setPasswordResult(null)} />
    </Card>
  );
}
