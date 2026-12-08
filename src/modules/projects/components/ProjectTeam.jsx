import { LogOut, Pencil, UserPlus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { addProjectMember, listProjectMembers, removeProjectMember, updateProjectMember } from '../../../api/projects.api';
import { Avatar } from '../../../components/Avatar/Avatar';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ConfirmDialog } from '../../../components/ConfirmDialog/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Input } from '../../../components/Form/Input';
import { Select } from '../../../components/Form/Select';
import { Modal } from '../../../components/Modal/Modal';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { Switch } from '../../../components/Switch/Switch';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { todayIn } from '../../../utils/dates';
import { errorMessage } from '../../../utils/errors';
import { formatDateOnly } from '../../../utils/format';
import { useProjectLookups } from '../hooks/useProjectLookups';

/** Equipo del proyecto: miembros activos (y, si se pide, los que salieron). */
export function ProjectTeam({ project, canEdit, refreshKey, onChanged }) {
  const toast = useToast();
  const [includeFormer, setIncludeFormer] = useState(false);
  const [state, setState] = useState({ rows: [], loading: true });
  const [form, setForm] = useState(null);
  const [removing, setRemoving] = useState(null);

  useEffect(() => {
    let active = true;
    listProjectMembers(project.id, { includeFormer })
      .then((rows) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [project.id, includeFormer, refreshKey]);

  const activeCount = state.rows.filter((m) => m.isActive).length;

  const confirmRemove = async () => {
    try {
      await removeProjectMember(removing.id);
      toast.success(`${removing.employee.fullName} salió del equipo.`);
      setRemoving(null);
      onChanged();
    } catch (error) {
      setRemoving(null);
      toast.error(errorMessage(error), { title: 'No se pudo retirar' });
    }
  };

  return (
    <Card
      title="Equipo"
      subtitle={state.loading ? undefined : `${activeCount} ${activeCount === 1 ? 'persona activa' : 'personas activas'}`}
      actions={
        canEdit && (
          <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => setForm({ mode: 'add' })}>
            Agregar
          </Button>
        )
      }
    >
      <label className="project-team__former">
        <Switch checked={includeFormer} label="Ver también a quienes salieron" onChange={setIncludeFormer} />
        <span>Ver también a quienes salieron</span>
      </label>

      {state.loading ? (
        <Skeleton height="56px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={Users} title="Sin equipo" description="Agrega a los colaboradores que trabajan en este proyecto." />
      ) : (
        <ul className="project-team">
          {state.rows.map((member, index) => (
            <li key={member.id} className={`project-team__member${member.isActive ? '' : ' project-team__member--former'}`} style={{ '--i': index }}>
              <Avatar name={member.employee.fullName} size="sm" muted={!member.isActive} />
              <div className="project-team__body">
                <p className="project-team__name">
                  {member.employee.fullName}
                  {member.employee.id === project.manager?.id && <span className="project-team__badge">Responsable</span>}
                </p>
                <p className="project-team__meta">
                  {member.role ?? member.employee.position}
                  <span>
                    {member.isActive
                      ? `desde ${formatDateOnly(member.joinedAt)}`
                      : `${formatDateOnly(member.joinedAt)} – ${formatDateOnly(member.leftAt)}`}
                  </span>
                </p>
              </div>
              {canEdit && member.isActive && (
                <div className="project-team__actions">
                  <Button variant="ghost" size="sm" icon={Pencil} iconOnly title="Cambiar rol" aria-label={`Cambiar el rol de ${member.employee.fullName}`} onClick={() => setForm({ mode: 'edit', member })} />
                  <Button variant="ghost" size="sm" icon={LogOut} iconOnly title="Retirar del proyecto" aria-label={`Retirar a ${member.employee.fullName}`} onClick={() => setRemoving(member)} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal open={Boolean(form)} onClose={() => setForm(null)} size="sm" title={form?.mode === 'edit' ? 'Cambiar rol' : 'Agregar al equipo'} description={form?.member?.employee.fullName}>
        {form && (
          <MemberForm
            key={form.member?.id ?? 'new'}
            project={project}
            member={form.member}
            activeIds={state.rows.filter((m) => m.isActive).map((m) => m.employee.id)}
            onCancel={() => setForm(null)}
            onSaved={() => {
              setForm(null);
              onChanged();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        title="¿Retirar del proyecto?"
        message={removing ? `${removing.employee.fullName} dejará de estar en el equipo desde hoy. Se conserva su historial y puede volver a entrar después.` : ''}
        confirmLabel="Retirar"
        tone="danger"
        onConfirm={confirmRemove}
        onClose={() => setRemoving(null)}
      />
    </Card>
  );
}

function MemberForm({ project, member, activeIds, onCancel, onSaved }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const { employees } = useProjectLookups();
  const today = todayIn(me.company?.timezone);
  const [employeeId, setEmployeeId] = useState('');
  const [role, setRole] = useState(member?.role ?? '');
  const [joinedAt, setJoinedAt] = useState(member?.joinedAt ?? today);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const options = employees.filter((e) => !activeIds.includes(e.id));

  const submit = async (event) => {
    event.preventDefault();
    const next = {};
    if (!member && !employeeId) next.employeeId = 'Elige el colaborador';
    if (role.trim() && role.trim().length < 2) next.role = 'Mínimo 2 caracteres';
    if (joinedAt > today) next.joinedAt = 'No puede ser futura';
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      if (member) {
        await updateProjectMember(member.id, { role: role.trim() || null, joinedAt });
        toast.success('Se actualizó el rol.');
      } else {
        const added = await addProjectMember(project.id, { employeeId, role: role.trim() || undefined, joinedAt });
        toast.success(`${added.employee.fullName} se unió al equipo.`);
      }
      onSaved();
    } catch (error) {
      setBusy(false);
      const field = error.details?.[0]?.field;
      if (field) return setErrors({ [field]: error.details[0].message ?? error.message });
      toast.error(errorMessage(error), { title: 'No se pudo guardar' });
    }
  };

  return (
    <form className="project-form" onSubmit={submit} noValidate>
      {!member && (
        <Select
          label="Colaborador"
          required
          value={employeeId}
          onChange={(event) => setEmployeeId(event.target.value)}
          options={[{ value: '', label: options.length ? 'Elige un colaborador' : 'Todos los colaboradores activos ya están' }, ...options.map((e) => ({ value: e.id, label: `${e.fullName} · ${e.position}` }))]}
          error={errors.employeeId}
        />
      )}
      <Input label="Rol en el proyecto" placeholder="Ej.: Backend, QA, Tech lead" value={role} onChange={(event) => setRole(event.target.value)} error={errors.role} data-autofocus={member ? true : undefined} />
      <Input label="Entrada al proyecto" type="date" max={today} value={joinedAt} onChange={(event) => setJoinedAt(event.target.value)} error={errors.joinedAt} />
      <div className="project-form__actions">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy}>
          {member ? 'Guardar' : 'Agregar'}
        </Button>
      </div>
    </form>
  );
}
