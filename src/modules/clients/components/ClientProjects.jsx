import { FolderKanban, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listProjects } from '../../../api/projects.api';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { EmptyState } from '../../../components/EmptyState/EmptyState';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { ProjectStatus } from '../../projects/components/ProjectBits';
import { ProjectFormModal } from '../../projects/components/ProjectFormModal';

/**
 * Proyectos del cliente (solo con `projects.read`; si el usuario no ve todos
 * los proyectos, aparecen solo aquellos en los que participa).
 */
export function ClientProjects({ client, canCreate, refreshKey }) {
  const [state, setState] = useState({ rows: [], loading: true });
  const [creating, setCreating] = useState(false);
  const [localKey, setLocalKey] = useState(0);

  useEffect(() => {
    let active = true;
    listProjects({ clientId: client.id, limit: 50, archived: 'all' })
      .then(({ rows }) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [client.id, refreshKey, localKey]);

  return (
    <Card
      title="Proyectos"
      subtitle={state.loading ? undefined : `${state.rows.length} ${state.rows.length === 1 ? 'proyecto' : 'proyectos'}`}
      actions={
        canCreate && (
          <Button size="sm" variant="secondary" icon={Plus} onClick={() => setCreating(true)}>
            Nuevo
          </Button>
        )
      }
    >
      {state.loading ? (
        <Skeleton height="48px" radius="10px" />
      ) : state.rows.length === 0 ? (
        <EmptyState icon={FolderKanban} title="Sin proyectos" description="Cuando ganes una oportunidad, crea aquí el proyecto." />
      ) : (
        <ul className="client-projects">
          {state.rows.map((project, index) => (
            <li key={project.id} style={{ '--i': index }}>
              <Link to={`/projects/${project.id}`} className={`client-projects__item${project.isArchived ? ' client-projects__item--archived' : ''}`}>
                <span className="client-projects__code">{project.code}</span>
                <span className="client-projects__name">{project.name}</span>
                <ProjectStatus status={project.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <ProjectFormModal
        state={creating ? { mode: 'create', initial: { clientId: client.id } } : null}
        onClose={() => setCreating(false)}
        onSaved={() => {
          setCreating(false);
          setLocalKey((key) => key + 1);
        }}
      />
    </Card>
  );
}
