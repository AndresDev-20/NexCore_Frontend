import { History } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getProjectStatusHistory } from '../../../api/projects.api';
import { Card } from '../../../components/Card/Card';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { formatDateTime } from '../../../utils/format';
import { ProjectStatus } from './ProjectBits';

/** Historial de estados del proyecto (el más reciente primero). */
export function ProjectStatusTimeline({ project, refreshKey }) {
  const [state, setState] = useState({ rows: [], loading: true });

  useEffect(() => {
    let active = true;
    getProjectStatusHistory(project.id)
      .then((rows) => active && setState({ rows, loading: false }))
      .catch(() => active && setState({ rows: [], loading: false }));
    return () => {
      active = false;
    };
  }, [project.id, refreshKey]);

  return (
    <Card title="Historial de estados" subtitle="Cada cambio con su fecha, autor y nota.">
      {state.loading ? (
        <Skeleton height="48px" radius="10px" />
      ) : (
        <ol className="status-history">
          {state.rows.map((row, index) => (
            <li key={row.id} className="status-history__item" style={{ '--i': index }}>
              <span className={`status-history__dot project-status--${row.toStatus}`} aria-hidden="true" />
              <div>
                <p className="status-history__change">
                  {row.fromStatus ? (
                    <>
                      <ProjectStatus status={row.fromStatus} /> <span aria-hidden="true">→</span> <ProjectStatus status={row.toStatus} />
                    </>
                  ) : (
                    <>
                      <History aria-hidden="true" /> Creado como <ProjectStatus status={row.toStatus} />
                    </>
                  )}
                </p>
                <p className="status-history__meta">
                  {formatDateTime(row.changedAt)}
                  {row.changedBy && ` · ${row.changedBy.fullName}`}
                </p>
                {row.note && <p className="status-history__note">{row.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
