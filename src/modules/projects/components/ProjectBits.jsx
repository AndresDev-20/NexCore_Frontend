import { PROJECT_PRIORITIES, PROJECT_STATUSES } from '../project-labels';
import '../Projects.css';

/** Estado del proyecto con su color propio (cada estado tiene uno). */
export function ProjectStatus({ status }) {
  return (
    <span className={`project-status project-status--${status}`}>
      <span className="project-status__dot" aria-hidden="true" />
      {PROJECT_STATUSES[status]?.label ?? status}
    </span>
  );
}

/** Prioridad con icono. */
export function ProjectPriority({ priority, compact = false }) {
  const info = PROJECT_PRIORITIES[priority];
  if (!info) return null;
  const Icon = info.icon;
  return (
    <span className={`project-priority project-priority--${priority}`} title={`Prioridad ${info.label.toLowerCase()}`}>
      <Icon aria-hidden="true" />
      {!compact && info.label}
    </span>
  );
}

/** Etiquetas de tecnologías; muestra `max` y resume el resto ("+3"). */
export function TechTags({ technologies = [], max = 3 }) {
  if (!technologies.length) return null;
  const shown = technologies.slice(0, max);
  const rest = technologies.length - shown.length;
  return (
    <span className="tech-tags">
      {shown.map((tech) => (
        <span key={tech} className="tech-tags__tag">
          {tech}
        </span>
      ))}
      {rest > 0 && (
        <span className="tech-tags__tag tech-tags__tag--more" title={technologies.slice(max).join(', ')}>
          +{rest}
        </span>
      )}
    </span>
  );
}
