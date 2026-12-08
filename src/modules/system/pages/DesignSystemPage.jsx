import { ArrowRight, Plus, Save, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '../../../components/Badge/Badge';
import { Button } from '../../../components/Button/Button';
import { Skeleton } from '../../../components/Skeleton/Skeleton';
import { ApiStatus } from '../components/ApiStatus';
import { ComponentsShowcase } from '../components/ComponentsShowcase';
import './DesignSystemPage.css';

const PALETTE = [
  { name: 'Black', hex: '#000411', token: '--nx-black' },
  { name: 'Navy 900', hex: '#010B23', token: '--nx-navy-900' },
  { name: 'Navy 800', hex: '#061126', token: '--nx-navy-800' },
  { name: 'Blue 600', hex: '#006CFF', token: '--nx-blue-600' },
  { name: 'Blue 500', hex: '#008CFF', token: '--nx-blue-500' },
  { name: 'Cyan 400', hex: '#00E5FF', token: '--nx-cyan-400' },
  { name: 'Steel 400', hex: '#659ECC', token: '--nx-steel-400' },
  { name: 'Gray 400', hex: '#A8B3C2', token: '--nx-gray-400' },
  { name: 'Gray 100', hex: '#F4F7FA', token: '--nx-gray-100' },
];

/**
 * Sistema de diseño de NexCore (solo visible en desarrollo, ruta /design-system).
 * Referencia para validar colores, tipografía, componentes y animaciones.
 */
export function DesignSystemPage() {
  const [saving, setSaving] = useState(false);

  const simulateSave = () => {
    setSaving(true);
    window.setTimeout(() => setSaving(false), 1600);
  };

  return (
    <div className="design-preview">
      <div className="design-preview__layout">
        <div className="design-preview__column">
          <section className="design-preview__section animate-in" style={{ '--i': 1 }}>
            <h2 className="design-preview__section-title">Paleta Nexoon</h2>
            <ul className="swatch-grid">
              {PALETTE.map((color, index) => (
                <li
                  key={color.token}
                  className="swatch animate-in"
                  style={{ '--i': index + 2, '--swatch-color': `var(${color.token})` }}
                >
                  <span className="swatch__chip" />
                  <span className="swatch__name">{color.name}</span>
                  <span className="swatch__hex">{color.hex}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="design-preview__section animate-in" style={{ '--i': 3 }}>
            <h2 className="design-preview__section-title">Tipografía</h2>
            <div className="type-scale">
              <p className="type-scale__display">Centro de operaciones</p>
              <h1>Título de página · Exo 2</h1>
              <h3>Subtítulo de sección</h3>
              <p className="type-scale__body">
                Texto de interfaz en Inter. Legible en tablas, formularios y reportes, con
                cifras alineadas para valores financieros:
              </p>
              <p className="type-scale__numbers tabular-nums">
                COP 12.480.000,00 · USD 3.150,75
              </p>
            </div>
          </section>

          <section className="design-preview__section animate-in" style={{ '--i': 4 }}>
            <h2 className="design-preview__section-title">Botones</h2>
            <div className="design-preview__row">
              <Button icon={Plus}>Nuevo proyecto</Button>
              <Button variant="secondary" icon={Save} loading={saving} onClick={simulateSave}>
                {saving ? 'Guardando…' : 'Guardar'}
              </Button>
              <Button variant="ghost" icon={ArrowRight}>
                Ver detalle
              </Button>
              <Button variant="danger" icon={Trash2}>
                Anular
              </Button>
            </div>
            <div className="design-preview__row">
              <Button size="sm">Pequeño</Button>
              <Button size="lg">Grande</Button>
              <Button variant="secondary" disabled>
                Deshabilitado
              </Button>
              <Button variant="secondary" icon={Plus} iconOnly aria-label="Agregar" />
            </div>
          </section>
        </div>

        <div className="design-preview__column">
          <div className="animate-in" style={{ '--i': 2 }}>
            <ApiStatus />
          </div>

          <section className="design-preview__section animate-in" style={{ '--i': 5 }}>
            <h2 className="design-preview__section-title">Estados</h2>
            <div className="design-preview__row">
              <Badge tone="success" dot>
                Pagado
              </Badge>
              <Badge tone="warning" dot>
                Pendiente
              </Badge>
              <Badge tone="danger" dot>
                Vencido
              </Badge>
              <Badge tone="primary" dot pulse>
                En producción
              </Badge>
              <Badge>Borrador</Badge>
            </div>
          </section>

          <section className="design-preview__section animate-in" style={{ '--i': 6 }}>
            <h2 className="design-preview__section-title">Carga de contenido</h2>
            <div className="skeleton-demo">
              <Skeleton width="40%" height="12px" />
              <Skeleton width="70%" height="28px" />
              <Skeleton width="100%" height="64px" radius="10px" />
            </div>
          </section>
        </div>
      </div>

      <h2 className="design-preview__heading">Componentes</h2>
      <ComponentsShowcase />
    </div>
  );
}
