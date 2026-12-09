import { http } from './http';

/**
 * Finanzas (Fases 13 y 14). Todos los importes llegan como texto decimal
 * ("1190000.00"): se muestran con formatMoney y nunca se suman en el navegador.
 */

/**
 * Resumen del período en moneda base: invoiced, incurred, profit, received,
 * paid, netCashFlow, withholdings, receivables, payables, accounts y months.
 * params: { dateFrom?, dateTo? } (por defecto, el mes en curso).
 */
export async function getFinanceSummary(params) {
  const response = await http.get('/finance/summary', { params });
  return response.data.data;
}

/** Saldo de cada cuenta al cierre de `date` y totales por moneda. params: { date?, includeInactive? } */
export async function getAccountBalances(params) {
  const response = await http.get('/financial-accounts/balances', { params });
  return response.data.data;
}

/* --------------------------- Proveedores (13.1) --------------------------- */

/** params: { page, limit, search, status, archived: 'false'|'true'|'all', sort, order } */
export async function listVendors(params) {
  const response = await http.get('/vendors', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function createVendor(data) {
  const response = await http.post('/vendors', data);
  return response.data.data;
}

export async function updateVendor(id, data) {
  const response = await http.patch(`/vendors/${id}`, data);
  return response.data.data;
}

export async function setVendorArchived(id, archived) {
  const response = await http.post(`/vendors/${id}/${archived ? 'archive' : 'unarchive'}`);
  return response.data.data;
}

/* ----------------------- Cuentas financieras (13.1, 13.5) ----------------------- */

export async function getFinancialAccount(id) {
  const response = await http.get(`/financial-accounts/${id}`);
  return response.data.data;
}

/** Exige finance.approve. Solo los últimos 4 dígitos de la cuenta. */
export async function createFinancialAccount(data) {
  const response = await http.post('/financial-accounts', data);
  return response.data.data;
}

/** Moneda y saldo inicial no cambian si la cuenta ya tiene movimientos (409). */
export async function updateFinancialAccount(id, data) {
  const response = await http.patch(`/financial-accounts/${id}`, data);
  return response.data.data;
}

/** Extracto: { account, dateFrom, dateTo, openingBalance, inflows, outflows, closingBalance, movements } */
export async function getAccountMovements(id, params) {
  const response = await http.get(`/financial-accounts/${id}/movements`, { params });
  return response.data.data;
}

/* --------------------------- Traslados (13.5) --------------------------- */

/** params: { page, limit, accountId, status, dateFrom, dateTo, includeReversals } */
export async function listTransfers(params) {
  const response = await http.get('/account-transfers', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** { fromAccountId, toAccountId, amountFrom, amountTo?, transferDate?, reference?, notes? } (finance.approve) */
export async function createTransfer(data) {
  const response = await http.post('/account-transfers', data);
  return response.data.data;
}

/** { reason } (finance.void): crea el movimiento compensatorio con fecha de hoy. */
export async function voidTransfer(id, reason) {
  const response = await http.post(`/account-transfers/${id}/void`, { reason });
  return response.data.data;
}

/* ------------- Cuentas por cobrar y por pagar (13.2, 13.3, 14.3) ------------- */

const DOCUMENT_PATHS = { receivable: '/receivables', payable: '/payables' };

/** kind: 'receivable' | 'payable'. params: { page, limit, status (incluye open/overdue), clientId|vendorId, projectId, search, sort, order, … } */
export async function listDocuments(kind, params) {
  const response = await http.get(DOCUMENT_PATHS[kind], { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** Detalle con `payments` (aplicaciones con su pago; las anuladas quedan marcadas). */
export async function getDocument(kind, id) {
  const response = await http.get(`${DOCUMENT_PATHS[kind]}/${id}`);
  return response.data.data;
}

/** Borrador. Con { issue: true, exchangeRate? } crea y emite en un paso (exige finance.approve). */
export async function createDocument(kind, data) {
  const response = await http.post(DOCUMENT_PATHS[kind], data);
  return response.data.data;
}

/** Borrador: todos los campos. Emitida: solo notes y externalInvoiceNumber. */
export async function updateDocument(kind, id, data) {
  const response = await http.patch(`${DOCUMENT_PATHS[kind]}/${id}`, data);
  return response.data.data;
}

/** Solo borradores. */
export async function deleteDocument(kind, id) {
  await http.delete(`${DOCUMENT_PATHS[kind]}/${id}`);
}

/** { exchangeRate? } (finance.approve) */
export async function issueDocument(kind, id, data = {}) {
  const response = await http.post(`${DOCUMENT_PATHS[kind]}/${id}/issue`, data);
  return response.data.data;
}

/** Solo emitidas sin pagos aplicados (finance.void). */
export async function voidDocument(kind, id, reason) {
  const response = await http.post(`${DOCUMENT_PATHS[kind]}/${id}/void`, { reason });
  return response.data.data;
}

/**
 * "Gasto ya pagado" (finance.create + finance.approve): cuenta por pagar emitida
 * y su egreso confirmado en una transacción. Devuelve { payable, payment }.
 * data: campos de la cuenta por pagar + exchangeRate? + payment: { financialAccountId,
 * paymentDate?, paymentMethodId?, reference?, notes?, allocationRate?, exchangeRate? }
 */
export async function recordPaidExpense(data) {
  const response = await http.post('/payables/paid', data);
  return response.data.data;
}

/* ------------------------------ Pagos (13.4, 14.5) ------------------------------ */

/** params: { page, limit, direction, status, clientId, vendorId, financialAccountId, dateFrom, dateTo, search, withUnapplied, includeReversals } */
export async function listPayments(params) {
  const response = await http.get('/payments', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

/** Detalle con allocations, reverses/reversal y quién creó, confirmó y anuló. */
export async function getPayment(id) {
  const response = await http.get(`/payments/${id}`);
  return response.data.data;
}

/**
 * Borrador: { direction, clientId|vendorId, financialAccountId, amount, paymentDate?, paymentMethodId?,
 * reference?, notes?, allocations? }. Con { confirm: true, exchangeRate? } se confirma en el mismo
 * paso (exige finance.approve).
 */
export async function createPayment(data) {
  const response = await http.post('/payments', data);
  return response.data.data;
}

/** Solo borradores; `allocations` reemplaza las anteriores. */
export async function updatePayment(id, data) {
  const response = await http.patch(`/payments/${id}`, data);
  return response.data.data;
}

export async function deletePayment(id) {
  await http.delete(`/payments/${id}`);
}

/** { exchangeRate? } (finance.approve) */
export async function confirmPayment(id, data = {}) {
  const response = await http.post(`/payments/${id}/confirm`, data);
  return response.data.data;
}

/** Aplica el saldo a favor de un pago confirmado. { allocations } (finance.approve) */
export async function allocatePayment(id, allocations) {
  const response = await http.post(`/payments/${id}/allocations`, { allocations });
  return response.data.data;
}

/** { reason } (finance.void): reversa las aplicaciones y crea la compensación con fecha de hoy. */
export async function voidPayment(id, reason) {
  const response = await http.post(`/payments/${id}/void`, { reason });
  return response.data.data;
}

/* --------------------- Resúmenes por cliente y proyecto (14.6) --------------------- */

/** { baseCurrency, receivables: { documents, openDocuments, overdueDocuments, subtotal, total, paid, balance, overdue, byCurrency }, credit: [{ currencyCode, amount }] } */
export async function getClientFinanceSummary(clientId) {
  const response = await http.get(`/finance/clients/${clientId}/summary`);
  return response.data.data;
}

/** { baseCurrency, invoiced, costs, margin, marginRatio } (en moneda base a la tasa de emisión, sin IVA en el margen) */
export async function getProjectFinanceSummary(projectId) {
  const response = await http.get(`/finance/projects/${projectId}/summary`);
  return response.data.data;
}

/* ---------------- Gastos personales: retiros del dueño (Fase 31) ---------------- */

/** params: { page, limit, dateFrom, dateTo, accountId, categoryId, status, search, includeReversals } → { rows, meta: { …paginación, totals } } */
export async function listWithdrawals(params) {
  const response = await http.get('/owner-withdrawals', { params });
  return { rows: response.data.data, meta: response.data.meta };
}

export async function getWithdrawal(id) {
  const response = await http.get(`/owner-withdrawals/${id}`);
  return response.data.data;
}

/** data: { financialAccountId, categoryId, amount, description, withdrawalDate?, notes?, exchangeRate? } → el retiro con `warnings` */
export async function createWithdrawal(data) {
  const response = await http.post('/owner-withdrawals', data);
  return response.data.data;
}

export async function voidWithdrawal(id, reason) {
  const response = await http.post(`/owner-withdrawals/${id}/void`, { reason });
  return response.data.data;
}
