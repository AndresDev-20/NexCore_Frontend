import { initials } from '../../utils/text';
import './Avatar.css';

/**
 * Avatar con iniciales. El color se deriva del nombre (siempre el mismo para
 * la misma persona) dentro de la paleta de Nexoon.
 * @param {'sm'|'md'|'lg'} size
 */
export function Avatar({ name, size = 'md', muted = false }) {
  const hue = [...String(name ?? '')].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4;
  return (
    <span className={`avatar avatar--${size} avatar--tone-${hue}${muted ? ' avatar--muted' : ''}`} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
