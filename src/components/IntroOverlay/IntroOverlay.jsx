import { useEffect, useState } from 'react';
import { Terminal } from '../Terminal/Terminal';
import { timeLines } from '../Terminal/terminal-timing';
import './IntroOverlay.css';

const KEY = 'nexcore.intro';
const SPEED = 11;
const GAP = 90;
const LINES = [
  { kind: 'cmd', text: 'andres.dev deploy nexcore' },
  { kind: 'bar', text: 'compilando módulos' },
  { kind: 'step', text: 'conectando finanzas', done: true },
  { kind: 'step', text: 'sincronizando proyectos y clientes', done: true },
  { kind: 'step', text: 'cifrando la sesión', done: true },
  { kind: 'ok', text: 'NexCore listo' },
];
const { total } = timeLines(LINES, SPEED, GAP);
// Después de la terminal se arma el logo; luego la pantalla se desvanece.
const LOGO_MS = 900;
const FADE_MS = 450;

function shouldShow() {
  try {
    if (sessionStorage.getItem(KEY)) return false;
    sessionStorage.setItem(KEY, '1');
  } catch {
    /* sin almacenamiento: se muestra igual */
  }
  return true;
}

/**
 * Pantalla de entrada de andres.dev (Fase 32, tarea 32.4): una vez por sesión
 * del navegador, una terminal «despliega» NexCore y se arma el logo. La app
 * carga por debajo; tocar la pantalla o cualquier tecla la salta. Con
 * «reducir movimiento» se muestra un instante, sin animación.
 */
export function IntroOverlay() {
  const [phase, setPhase] = useState(() => (shouldShow() ? 'playing' : 'gone'));

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const show = reduced ? 700 : total + LOGO_MS;
    const timer = setTimeout(() => setPhase('leaving'), show);
    const skip = () => setPhase('leaving');
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'leaving') return undefined;
    const timer = setTimeout(() => setPhase('gone'), FADE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div className={`intro${phase === 'leaving' ? ' intro--leaving' : ''}`} role="status" aria-label="Cargando NexCore" onClick={() => setPhase('leaving')} style={{ '--logo-delay': `${total}ms` }}>
      <div className="intro__grid" aria-hidden="true" />
      <div className="intro__glow" aria-hidden="true" />
      <Terminal lines={LINES} speed={SPEED} gap={GAP} className="intro__terminal" />
      <div className="intro__brand" aria-hidden="true">
        <img className="intro__mark" src="/brand/nexcore-mark-192.png" alt="" width="64" height="64" />
        <p className="intro__name">
          {'NexCore'.split('').map((letter, index) => (
            <span key={index} style={{ '--i': index }} className={index >= 3 ? 'intro__name--core' : undefined}>
              {letter}
            </span>
          ))}
        </p>
        <p className="intro__by">
          desarrollado por <strong>andres.dev</strong>
        </p>
      </div>
      <p className="intro__skip">Toca para entrar</p>
    </div>
  );
}
