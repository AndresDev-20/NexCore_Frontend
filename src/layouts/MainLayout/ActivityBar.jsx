import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { subscribeActivity } from '../../api/activity';
import './ActivityBar.css';

const SHOW_AFTER_MS = 300;
const HIDE_AFTER_MS = 250;

const SECTIONS = {
  '': 'el tablero',
  clients: 'clientes',
  projects: 'proyectos',
  finance: 'finanzas',
  contracts: 'contratos',
  infrastructure: 'infraestructura',
  products: 'productos',
  tasks: 'tareas',
  calendar: 'el calendario',
  documents: 'documentos',
  reports: 'reportes',
  team: 'el equipo',
  settings: 'la configuración',
  notifications: 'los avisos',
  coffee: 'el café',
};

/**
 * Carga corta de andres.dev (Fase 32, 32.4): si una petición tarda más de
 * 300 ms aparece una línea luminosa bajo el encabezado y una mini terminal
 * «› cargando proyectos…». No frena nada: solo acompaña lo que ya ocurre.
 */
export function ActivityBar() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let showTimer = null;
    let hideTimer = null;
    const unsubscribe = subscribeActivity((pending) => {
      if (pending > 0) {
        clearTimeout(hideTimer);
        if (!showTimer) showTimer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
      } else {
        clearTimeout(showTimer);
        showTimer = null;
        hideTimer = setTimeout(() => setVisible(false), HIDE_AFTER_MS);
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(showTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  const section = SECTIONS[pathname.split('/')[1] ?? ''] ?? 'datos';
  return (
    <div className={`activity${visible ? ' activity--on' : ''}`} aria-hidden="true">
      <span className="activity__bar" />
      <span className="activity__chip">
        <span className="activity__prompt">›</span> cargando {section}
        <span className="activity__cursor" />
      </span>
    </div>
  );
}
