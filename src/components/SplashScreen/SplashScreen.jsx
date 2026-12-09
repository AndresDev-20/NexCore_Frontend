import { Terminal } from '../Terminal/Terminal';
import './SplashScreen.css';

const LINES = [
  { kind: 'cmd', text: 'nexcore iniciar --sesion' },
  { kind: 'step', text: 'verificando tu acceso…' },
];

/** Pantalla mientras se comprueba la sesión al abrir NexCore (terminal de andres.dev, Fase 32). */
export function SplashScreen() {
  return (
    <div className="splash" role="status" aria-live="polite">
      <div className="splash__mark">
        <span className="splash__ring" aria-hidden="true" />
        <img className="splash__image" src="/brand/nexcore-mark-192.png" alt="" width="96" height="96" />
      </div>
      <Terminal lines={LINES} speed={18} compact className="splash__terminal" />
      <p className="sr-only">Cargando NexCore…</p>
    </div>
  );
}
