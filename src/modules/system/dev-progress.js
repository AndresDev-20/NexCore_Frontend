/**
 * Avance del desarrollo de NexCore (solo se muestra con `npm run dev`).
 *
 * Fuente: docs/PROGRESS.md. Se actualiza a mano junto con ese archivo cada vez
 * que el propietario aprueba una tarea o cierra una fase. Las fases desde la 21
 * son una estimación: sus nombres y su número pueden cambiar al diseñarlas.
 *
 * status de fase: 'approved' | 'current' | 'pending'
 * status de tarea: 'approved' | 'review' (entregada, esperando aprobación) | 'pending'
 */
export const DEV_PROGRESS = {
  updatedOn: '2026-12-10',
  currentPhase: 30,
  phases: [
    { number: 1, layer: 'Backend', title: 'Fundaciones', status: 'approved' },
    { number: 2, layer: 'Frontend', title: 'Sistema de diseño y layout', status: 'approved' },
    { number: 3, layer: 'Backend', title: 'Autenticación y permisos', status: 'approved' },
    { number: 4, layer: 'Frontend', title: 'Login y menú por permisos', status: 'approved' },
    { number: 5, layer: 'Backend', title: 'Empresa, monedas y catálogos', status: 'approved' },
    { number: 6, layer: 'Frontend', title: 'Configuración', status: 'approved' },
    { number: 7, layer: 'Backend', title: 'Usuarios, roles y equipo', status: 'approved' },
    { number: 8, layer: 'Frontend', title: 'Usuarios, roles y equipo', status: 'approved' },
    { number: 9, layer: 'Backend', title: 'Clientes y CRM', status: 'approved' },
    { number: 10, layer: 'Frontend', title: 'Clientes y CRM', status: 'approved' },
    { number: 11, layer: 'Backend', title: 'Proyectos', status: 'approved' },
    { number: 12, layer: 'Frontend', title: 'Proyectos', status: 'approved' },
    { number: 13, layer: 'Backend', title: 'Finanzas', status: 'approved' },
    { number: 14, layer: 'Frontend', title: 'Finanzas', status: 'approved' },
    { number: 15, layer: 'Backend', title: 'Infraestructura', status: 'approved' },
    { number: 16, layer: 'Frontend', title: 'Infraestructura', status: 'approved' },
    { number: 17, layer: 'Backend', title: 'Contratos y servicios recurrentes', status: 'approved' },
    { number: 18, layer: 'Frontend', title: 'Contratos y servicios recurrentes', status: 'approved' },
    { number: 19, layer: 'Backend', title: 'Tareas y horas', status: 'approved' },
    {
      number: 20,
      layer: 'Frontend',
      title: 'Tareas y horas',
      status: 'approved',
      tasks: [
        { id: '20.1', title: 'Base del módulo y lista', status: 'approved' },
        { id: '20.2', title: 'Tablero Kanban', status: 'approved' },
        { id: '20.3', title: 'Detalle con comentarios y horas', status: 'approved' },
        { id: '20.4', title: 'Pestaña Horas', status: 'approved' },
        { id: '20.5', title: 'Calendario e integración', status: 'approved' },
      ],
    },
    {
      number: 21,
      layer: 'Backend',
      title: 'Documentos, calendario y notificaciones',
      status: 'approved',
      tasks: [
        { id: '21.1', title: 'Documentos y almacenamiento privado', status: 'approved' },
        { id: '21.2', title: 'Vínculos y visibilidad', status: 'approved' },
        { id: '21.3', title: 'Calendario: eventos y vista unificada', status: 'approved' },
        { id: '21.4', title: 'Notificaciones y recordatorios', status: 'approved' },
        { id: '21.5', title: 'Integración y pruebas', status: 'approved' },
      ],
    },
    {
      number: 22,
      layer: 'Frontend',
      title: 'Documentos, calendario y notificaciones',
      status: 'approved',
      tasks: [
        { id: '22.1', title: 'Campana de notificaciones', status: 'approved' },
        { id: '22.2', title: 'Módulo Documentos', status: 'approved' },
        { id: '22.3', title: 'Documentos en las fichas', status: 'approved' },
        { id: '22.4', title: 'Calendario unificado y eventos', status: 'approved' },
        { id: '22.5', title: 'Integración y verificación', status: 'approved' },
      ],
    },
    {
      number: 23,
      layer: 'Backend',
      title: 'Productos y licencias',
      status: 'approved',
      tasks: [
        { id: '23.1', title: 'Catálogo, manifiestos y precios', status: 'approved' },
        { id: '23.2', title: 'Instalaciones y API para los productos', status: 'approved' },
        { id: '23.3', title: 'Licencias y firma', status: 'approved' },
        { id: '23.4', title: 'Estados por pagos y webhooks', status: 'approved' },
        { id: '23.5', title: 'Integración y verificación', status: 'approved' },
      ],
    },
    {
      number: 24,
      layer: 'Frontend',
      title: 'Productos y licencias',
      status: 'approved',
      tasks: [
        { id: '24.1', title: 'Base del módulo y Productos', status: 'approved' },
        { id: '24.2', title: 'Instalaciones', status: 'approved' },
        { id: '24.3', title: 'Licencias', status: 'approved' },
        { id: '24.4', title: 'Integración con clientes, avisos y Preferencias', status: 'approved' },
        { id: '24.5', title: 'Verificación integral', status: 'approved' },
      ],
    },
    {
      number: 25,
      layer: 'Backend',
      title: 'Indicadores del Dashboard',
      status: 'approved',
      tasks: [
        { id: '25.1', title: 'Base e indicadores operativos', status: 'approved' },
        { id: '25.2', title: 'Indicadores financieros', status: 'approved' },
        { id: '25.3', title: 'Tendencias para las gráficas', status: 'approved' },
        { id: '25.4', title: 'Paneles y alertas', status: 'approved' },
        { id: '25.5', title: 'Integración, rendimiento y verificación', status: 'approved' },
      ],
    },
    {
      number: 26,
      layer: 'Frontend',
      title: 'Dashboard',
      status: 'approved',
      tasks: [
        { id: '26.1', title: 'Base e indicadores operativos', status: 'approved' },
        { id: '26.2', title: 'Indicadores financieros', status: 'approved' },
        { id: '26.3', title: 'Gráficas', status: 'approved' },
        { id: '26.4', title: 'Alertas y paneles', status: 'approved' },
        { id: '26.5', title: 'Verificación', status: 'approved' },
      ],
    },
    {
      number: 27,
      layer: 'Backend',
      title: 'Reportes y exportación',
      status: 'approved',
      tasks: [
        { id: '27.1', title: 'Base de reportes e ingresos, gastos y flujo', status: 'approved' },
        { id: '27.2', title: 'Cartera por edades', status: 'approved' },
        { id: '27.3', title: 'Rentabilidad, infraestructura y recurrentes', status: 'approved' },
        { id: '27.4', title: 'Productividad y horas', status: 'approved' },
        { id: '27.5', title: 'Exportación a Excel y PDF', status: 'approved' },
        { id: '27.6', title: 'Rendimiento y verificación', status: 'approved' },
      ],
    },
    {
      number: 28,
      layer: 'Frontend',
      title: 'Reportes',
      status: 'approved',
      tasks: [
        { id: '28.1', title: 'Base y catálogo', status: 'approved' },
        { id: '28.2', title: 'Visor del reporte', status: 'approved' },
        { id: '28.3', title: 'Gráficas', status: 'approved' },
        { id: '28.4', title: 'Exportación', status: 'approved' },
        { id: '28.5', title: 'Integración y verificación', status: 'approved' },
      ],
    },
    {
      number: 29,
      layer: 'Ambos',
      title: 'Auditoría avanzada, notificaciones y monitoreo',
      status: 'approved',
      tasks: [
        { id: '29.1', title: 'Auditoría de seguridad y consulta avanzada', status: 'approved' },
        { id: '29.2', title: 'Pantalla de auditoría e historial', status: 'approved' },
        { id: '29.3', title: 'Preferencias y correo (backend)', status: 'approved' },
        { id: '29.4', title: 'Preferencias de notificación (pantalla)', status: 'approved' },
        { id: '29.5', title: 'Monitoreo (backend)', status: 'approved' },
        { id: '29.6', title: 'Monitoreo (pantalla)', status: 'approved' },
        { id: '29.7', title: 'Verificación y documentación', status: 'approved' },
      ],
    },
    {
      number: 30,
      layer: 'Ambos',
      title: 'Endurecimiento, pruebas integrales y despliegue',
      status: 'current',
      tasks: [
        { id: '30.1', title: 'Revisión de seguridad integral', status: 'approved' },
        { id: '30.2', title: 'Registros, salud y configuración de producción', status: 'approved' },
        { id: '30.3', title: 'Copias de seguridad y restauración', status: 'pending' },
        { id: '30.4', title: 'Carga por pantalla y rendimiento del frontend', status: 'pending' },
        { id: '30.5', title: 'Pruebas del frontend', status: 'pending' },
        { id: '30.6', title: 'Paquete de despliegue (Nginx, PM2, guía)', status: 'pending' },
        { id: '30.7', title: 'Regresión final y entrega', status: 'pending' },
      ],
    },
    {
      number: 31,
      layer: 'Ambos',
      title: 'Gastos: personales y del negocio',
      status: 'approved',
      tasks: [
        { id: '31.1', title: 'Gastos personales (backend)', status: 'approved' },
        { id: '31.2', title: 'Pantalla de gastos', status: 'approved' },
        { id: '31.3', title: 'Reportes, verificación y despliegue', status: 'approved' },
      ],
    },
    {
      number: 32,
      layer: 'Ambos',
      title: 'Ventas de proyectos y mensualidades',
      status: 'approved',
      tasks: [
        { id: '32.1', title: 'Ventas de proyectos (backend)', status: 'approved' },
        { id: '32.2', title: 'Utilidad = lo cobrado', status: 'approved' },
        { id: '32.3', title: 'Pantallas de ventas', status: 'approved' },
        { id: '32.4', title: 'Animaciones andres.dev', status: 'approved' },
        { id: '32.5', title: 'Verificación y despliegue', status: 'approved' },
      ],
    },
    {
      number: 33,
      layer: 'Frontend',
      title: 'NexCore 100 % responsivo',
      status: 'approved',
      tasks: [
        { id: '33.1', title: 'Componentes base responsivos', status: 'approved' },
        { id: '33.2', title: 'Módulo por módulo', status: 'approved' },
        { id: '33.3', title: 'Tablet, escritorio y verificación', status: 'approved' },
      ],
    },
    {
      number: 34,
      layer: 'Ambos',
      title: 'NexCoffe: el cultivo de café',
      status: 'approved',
      tasks: [
        { id: '34.1', title: 'Lotes, inversiones y plan (backend)', status: 'approved' },
        { id: '34.2', title: 'Pantallas de NexCoffe', status: 'approved' },
        { id: '34.3', title: 'Calendario, finanzas y auditoría', status: 'approved' },
        { id: '34.4', title: 'Pruebas y verificación', status: 'approved' },
        { id: '34.5', title: 'Despliegue', status: 'approved' },
      ],
    },
    {
      number: 35,
      layer: 'Ambos',
      title: 'NexCoffe: cosecha, ventas y ganancia',
      status: 'approved',
      tasks: [
        { id: '35.1', title: 'Recolectores, pesajes y pago semanal (backend)', status: 'approved' },
        { id: '35.2', title: 'Bodega, ventas, finanzas y ganancia (backend)', status: 'approved' },
        { id: '35.3', title: 'Pantallas de cosecha y recolectores', status: 'approved' },
        { id: '35.4', title: 'Ventas, bodega y panel con la ganancia', status: 'approved' },
        { id: '35.5', title: 'Pruebas y verificación', status: 'approved' },
        { id: '35.6', title: 'Despliegue', status: 'approved' },
        { id: '35.7', title: 'Menú en Levante y Producción', status: 'approved' },
      ],
    },
    {
      number: 36,
      layer: 'Frontend',
      title: 'Monitoreo con diseño gamer (HUD)',
      status: 'approved',
      tasks: [{ id: '36.1', title: 'Medidores HUD animados y responsivos', status: 'approved' }],
    },
  ],
};

/**
 * Cifras del avance: fases aprobadas + la fracción de tareas aprobadas de la
 * fase en curso, sobre el total de fases (incluidas las estimadas).
 */
export function progressStats({ phases, currentPhase }) {
  const approved = phases.filter((p) => p.status === 'approved').length;
  const current = phases.find((p) => p.number === currentPhase);
  const tasks = current?.tasks ?? [];
  const tasksApproved = tasks.filter((t) => t.status === 'approved').length;
  const fraction = tasks.length ? tasksApproved / tasks.length : 0;
  const total = phases.length;
  return {
    total,
    approved,
    remaining: total - approved - (current ? 1 : 0),
    percent: Math.round(((approved + fraction) / total) * 1000) / 10,
    current,
    tasksApproved,
    tasksTotal: tasks.length,
    inReview: tasks.filter((t) => t.status === 'review'),
    nextTask: tasks.find((t) => t.status !== 'approved'),
  };
}
