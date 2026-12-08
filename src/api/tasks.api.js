import { http } from './http';

/**
 * Tareas, comentarios y horas (Fases 19 y 20). La visibilidad la decide el
 * backend según el proyecto; las horas llegan como texto ("1.50").
 */

const page = (response) => ({ rows: response.data.data, meta: response.data.meta });
const data = (response) => response.data.data;

/* -------------------------------- Tareas -------------------------------- */

/**
 * params: { page, limit, projectId, status ('pending,in_progress'), priority,
 * assigneeEmployeeId, mine, dueBefore, overdue, search, includeClosed }
 */
export async function listTasks(params) {
  return page(await http.get('/tasks', { params }));
}

export async function getTask(id) {
  return data(await http.get(`/tasks/${id}`));
}

/** body: { projectId, title, status?, priority?, assigneeEmployeeId?, dueDate?, estimatedHours?, description? } */
export async function createTask(body) {
  return data(await http.post('/tasks', body));
}

/** body: { title?, description?, priority?, assigneeEmployeeId?, dueDate?, estimatedHours? } (sin proyecto ni estado). */
export async function updateTask(id, body) {
  return data(await http.patch(`/tasks/${id}`, body));
}

/** body: { status, index? }: estado y posición en su columna del tablero (por defecto, al final). */
export async function moveTask(id, body) {
  return data(await http.post(`/tasks/${id}/move`, body));
}

/** 409 si tiene horas registradas (se cancela en su lugar). */
export async function deleteTask(id) {
  await http.delete(`/tasks/${id}`);
}

/* ------------------------------ Comentarios ------------------------------ */

/** Del más antiguo al más reciente: [{ id, author, body, editedAt, createdAt, isMine }]. */
export async function listTaskComments(taskId) {
  return data(await http.get(`/tasks/${taskId}/comments`));
}

export async function addTaskComment(taskId, body) {
  return data(await http.post(`/tasks/${taskId}/comments`, { body }));
}

/** Solo el autor. */
export async function editTaskComment(id, body) {
  return data(await http.patch(`/task-comments/${id}`, { body }));
}

/** El autor, o quien tiene tasks.delete. */
export async function deleteTaskComment(id) {
  await http.delete(`/task-comments/${id}`);
}

/* --------------------------------- Horas --------------------------------- */

/** params: { page, limit, projectId, employeeId, taskId, mine, dateFrom, dateTo, billable }. hourlyCost y costAmount solo con team.costs. */
export async function listTimeEntries(params) {
  return page(await http.get('/time-entries', { params }));
}

/** params: { groupBy (project|employee|task|month|day), dateFrom, dateTo, projectId, employeeId, mine }. */
export async function getTimeSummary(params) {
  return data(await http.get('/time-entries/summary', { params }));
}

/** body: { projectId, minutes, employeeId?, taskId?, workDate?, description?, billable? } */
export async function createTimeEntry(body) {
  return data(await http.post('/time-entries', body));
}

/** body: { projectId?, taskId?, workDate?, minutes?, description?, billable? } (el colaborador no cambia). */
export async function updateTimeEntry(id, body) {
  return data(await http.patch(`/time-entries/${id}`, body));
}

export async function deleteTimeEntry(id) {
  await http.delete(`/time-entries/${id}`);
}
