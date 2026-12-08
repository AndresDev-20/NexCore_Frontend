import { CheckCircle2, Hammer } from 'lucide-react';
import { Badge } from '../../../components/Badge/Badge';
import './ModulePlaceholderPage.css';

/**
 * Página temporal de un módulo que aún no está construido.
 * Explica qué hará el módulo; no muestra datos inventados.
 */
export function ModulePlaceholderPage({ module }) {
  const Icon = module.icon;

  return (
    <section className="module-placeholder">
      <div className="module-placeholder__card">
        <span className="module-placeholder__icon-wrap" aria-hidden="true">
          <span className="module-placeholder__ring" />
          <Icon className="module-placeholder__icon" />
        </span>

        <Badge tone="primary" dot>
          <Hammer size={12} aria-hidden="true" /> En construcción
        </Badge>

        <h2 className="module-placeholder__title">{module.label}</h2>
        <p className="module-placeholder__description">{module.description}</p>

        {module.features?.length > 0 && (
          <ul className="module-placeholder__features">
            {module.features.map((feature, index) => (
              <li
                key={feature}
                className="module-placeholder__feature animate-in"
                style={{ '--i': index + 2 }}
              >
                <CheckCircle2 className="module-placeholder__check" aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
