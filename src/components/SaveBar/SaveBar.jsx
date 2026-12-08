import { RotateCcw, Save } from 'lucide-react';
import { Button } from '../Button/Button';
import './SaveBar.css';

/**
 * Barra flotante que aparece cuando un formulario tiene cambios sin guardar.
 * El botón "Guardar" debe ser de tipo submit del formulario: se pasa `form`.
 */
export function SaveBar({ visible, saving, onDiscard, form, message = 'Tienes cambios sin guardar' }) {
  if (!visible) return null;

  return (
    <div className="save-bar" role="region" aria-label="Cambios sin guardar">
      <span className="save-bar__dot" aria-hidden="true" />
      <p className="save-bar__message">{message}</p>
      <div className="save-bar__actions">
        <Button variant="ghost" size="sm" icon={RotateCcw} onClick={onDiscard} disabled={saving}>
          Descartar
        </Button>
        <Button type="submit" form={form} size="sm" icon={Save} loading={saving}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </div>
  );
}
