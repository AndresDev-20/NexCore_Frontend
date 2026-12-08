import { http } from './http';

/**
 * Listas mínimas para formularios (Fase 10).
 * CRM (clients.read): { baseCurrency, currencies: [{ code, name }], users: [{ id, fullName }] }
 */
export async function getCrmLookups() {
  const response = await http.get('/lookups/crm');
  return response.data.data;
}

/**
 * Finanzas (finance.read): { baseCurrency, currencies, defaultPaymentTermsDays,
 * clients, vendors, projects (con isArchived), incomeCategories, expenseCategories,
 * paymentMethods, accounts (activas), servers ({ id, name, status, cancelledOn }) }.
 */
export async function getFinanceLookups() {
  const response = await http.get('/lookups/finance');
  return response.data.data;
}

/**
 * Infraestructura (infrastructure.read): { baseCurrency, currencies, vendors,
 * clients, projects (con isArchived), servers ({ id, name, status, cancelledOn }),
 * domains ({ id, name, status }) }. Nunca IP ni precios.
 */
export async function getInfrastructureLookups() {
  const response = await http.get('/lookups/infrastructure');
  return response.data.data;
}

/**
 * Contratos (contracts.read): { baseCurrency, currencies, users, clients,
 * projects (con clientId e isArchived), incomeCategories }. Sin permisos de Finanzas.
 */
export async function getContractLookups() {
  const response = await http.get('/lookups/contracts');
  return response.data.data;
}

/**
 * Tareas y horas (tasks.read): { myEmployeeId, projects: [{ id, code, name,
 * managerEmployeeId, team: [{ id, fullName }], canLogForOthers }] }. Solo los
 * proyectos visibles y no archivados. Nunca costos.
 */
export async function getTaskLookups() {
  const response = await http.get('/lookups/tasks');
  return response.data.data;
}

/**
 * Documentos (documents.read): { categories, allowedExtensions, maxUploadMb,
 * clients, projects, contracts } según los permisos del usuario.
 */
export async function getDocumentLookups() {
  const response = await http.get('/lookups/documents');
  return response.data.data;
}
