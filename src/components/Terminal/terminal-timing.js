/** Tiempos de la mini terminal (Fase 32): cuánto tarda cada línea en escribirse. */
export const PREFIX = { cmd: '$ ', ok: '✔ ', step: '› ', bar: '› ', muted: '› ' };
export const BAR_MS = 700;

export function timeLines(lines, speed = 22, gap = 160) {
  let delay = 0;
  const timed = lines.map((line) => {
    const text = `${PREFIX[line.kind ?? 'step'] ?? '› '}${line.text}`;
    const duration = text.length * speed;
    const item = { ...line, text, delay, duration };
    delay += duration + gap + (line.kind === 'bar' ? BAR_MS : 0);
    return item;
  });
  return { timed, total: delay };
}
