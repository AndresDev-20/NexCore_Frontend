import { BarChart3, FolderKanban, Server, ShieldCheck, Users } from 'lucide-react';
import { useEffect } from 'react';
import { Brand } from '../../../components/Brand/Brand';
import { ThemeToggle } from '../../../components/ThemeToggle/ThemeToggle';
import './AuthLayout.css';

const HIGHLIGHTS = [
  { icon: FolderKanban, label: 'Proyectos' },
  { icon: BarChart3, label: 'Finanzas' },
  { icon: Server, label: 'Infraestructura' },
  { icon: Users, label: 'Equipo' },
];

/**
 * Estructura de las pantallas de acceso: panel de marca (con el logo oficial)
 * a la izquierda y formulario a la derecha. En móvil solo el formulario.
 */
export function AuthLayout({ title, subtitle, children }) {
  useEffect(() => {
    document.title = `${title} · NexCore`;
  }, [title]);

  return (
    <div className="auth-layout">
      <aside className="auth-layout__showcase" aria-hidden="true">
        <img
          className="auth-layout__poster"
          src="/brand/nexcore-poster.webp"
          alt=""
          width="1200"
          height="800"
        />
        <div className="auth-layout__overlay" />
        <div className="auth-layout__showcase-content">
          <p className="auth-layout__eyebrow">Plataforma privada de Nexoon</p>
          <h2 className="auth-layout__headline">
            Todo el negocio,
            <br />
            <span className="auth-layout__headline-accent">en un solo lugar.</span>
          </h2>
          <ul className="auth-layout__highlights">
            {HIGHLIGHTS.map(({ icon: Icon, label }, index) => (
              <li key={label} className="auth-layout__highlight" style={{ '--i': index + 3 }}>
                <Icon />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="auth-layout__panel">
        <div className="auth-layout__topbar">
          <ThemeToggle />
        </div>

        <div className="auth-layout__card">
          <div className="auth-layout__brand">
            <Brand size="lg" tagline />
          </div>

          <header className="auth-layout__header">
            <h1 className="auth-layout__title">{title}</h1>
            {subtitle && <p className="auth-layout__subtitle">{subtitle}</p>}
          </header>

          {children}
        </div>

        <p className="auth-layout__footer">
          <ShieldCheck aria-hidden="true" />
          Conexión protegida · Acceso solo para personal autorizado
        </p>
      </main>
    </div>
  );
}
