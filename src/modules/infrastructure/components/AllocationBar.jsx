import { Link } from 'react-router-dom';
import { formatPercent } from '../../../utils/format';
import { isZero } from '../infrastructure-labels';

const SEGMENT_COLORS = 6;

/**
 * Reparto de un servidor: un tramo por proyecto y el resto (rayado) como
 * costo general de Nexoon.
 * allocation: { projects: [{ projectId, code, name, allocationPct }], allocatedPct, unallocatedPct }
 * `legend` muestra cada proyecto con su porcentaje (en la ficha); sin ella, una línea de resumen (en el listado).
 */
export function AllocationBar({ allocation, legend = false, large = false }) {
  const projects = allocation?.projects ?? [];
  const general = allocation?.unallocatedPct ?? '100.00';
  // Los anchos son solo visuales: el porcentaje que se lee sale del texto original.
  const summary = projects.length
    ? `${projects.length === 1 ? projects[0].code : `${projects.length} proyectos`}${isZero(general) ? '' : ` · ${formatPercent(general)} general`}`
    : 'Todo como costo general';

  return (
    <div className={`infra-alloc${large ? ' infra-alloc--large' : ''}`}>
      <div className="infra-alloc__bar" role="img" aria-label={`Reparto: ${projects.map((p) => `${p.code} ${formatPercent(p.allocationPct)}`).join(', ') || 'sin proyectos'}; general ${formatPercent(general)}`}>
        {projects.map((project, index) => (
          <span
            key={project.projectId}
            className={`infra-alloc__segment infra-alloc__segment--${index % SEGMENT_COLORS}`}
            style={{ width: `${Number(project.allocationPct)}%` }}
            title={`${project.code} · ${formatPercent(project.allocationPct)}`}
          />
        ))}
      </div>
      {legend ? (
        <ul className="infra-alloc__legend">
          {projects.map((project, index) => (
            <li key={project.projectId} className="infra-alloc__item">
              <span className={`infra-alloc__swatch infra-alloc__segment--${index % SEGMENT_COLORS}`} aria-hidden="true" />
              <Link to={`/projects/${project.projectId}`}>
                {project.code} · {project.name}
              </Link>
              <span className="infra-alloc__pct">{formatPercent(project.allocationPct, 2)}</span>
            </li>
          ))}
          <li className="infra-alloc__item infra-alloc__item--general">
            <span className="infra-alloc__swatch infra-alloc__swatch--general" aria-hidden="true" />
            <span>Costo general de Nexoon</span>
            <span className="infra-alloc__pct">{formatPercent(general, 2)}</span>
          </li>
        </ul>
      ) : (
        <span className="infra-alloc__caption">{summary}</span>
      )}
    </div>
  );
}
