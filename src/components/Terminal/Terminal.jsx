import { timeLines } from './terminal-timing';
import './Terminal.css';

/**
 * Mini terminal de andres.dev (Fase 32, tarea 32.4): las líneas se escriben
 * solas, una tras otra, solo con CSS (sin temporizadores). Con «reducir
 * movimiento» aparecen todas de una vez.
 *
 * lines: [{ text, kind?: 'cmd' | 'step' | 'ok' | 'bar' | 'muted', done? }]
 *   cmd  → «$ texto» (comando)
 *   step → «› texto» y, si done, un ✔ al final
 *   ok   → «✔ texto» resaltado
 *   bar  → «› texto ▓▓▓▓░░» barra que se llena
 * speed: milisegundos por carácter (por defecto 22). gap: pausa entre líneas.
 */
export function Terminal({ title = 'andres.dev', lines, speed = 22, gap = 160, className = '', compact = false }) {
  const { timed, total: delay } = timeLines(lines, speed, gap);
  return (
    <div className={`terminal${compact ? ' terminal--compact' : ''} ${className}`.trim()} style={{ '--total': `${delay}ms` }} aria-hidden="true">
      <div className="terminal__bar">
        <span className="terminal__dot terminal__dot--red" />
        <span className="terminal__dot terminal__dot--yellow" />
        <span className="terminal__dot terminal__dot--green" />
        <span className="terminal__title">{title}</span>
      </div>
      <div className="terminal__body">
        {timed.map((line, index) => (
          <p
            key={index}
            className={`terminal__line terminal__line--${line.kind ?? 'step'}`}
            style={{ '--delay': `${line.delay}ms`, '--duration': `${line.duration}ms`, '--chars': line.text.length }}
          >
            <span className="terminal__text">{line.text}</span>
            {line.kind === 'bar' && <span className="terminal__progress" />}
            {line.done && <span className="terminal__check">✔</span>}
          </p>
        ))}
        <span className="terminal__cursor" style={{ '--delay': `${delay}ms` }} />
      </div>
    </div>
  );
}
