import { Banknote, CircleDollarSign, Landmark, Smartphone } from 'lucide-react';

/** Tipos de cuenta financiera (mismos valores que el backend). */
export const ACCOUNT_TYPES = {
  bank: { label: 'Banco', icon: Landmark },
  cash: { label: 'Caja', icon: Banknote },
  digital_wallet: { label: 'Billetera digital', icon: Smartphone },
  other: { label: 'Otra', icon: CircleDollarSign },
};

export const accountType = (type) => ACCOUNT_TYPES[type] ?? ACCOUNT_TYPES.other;

/** ¿El importe (texto decimal) es negativo? Sin convertir a número. */
export const isNegative = (amount) => typeof amount === 'string' && amount.trim().startsWith('-');

/** ¿El importe (texto decimal) es cero? */
export const isZero = (amount) => !amount || /^-?0+(\.0+)?$/.test(String(amount).trim());

export const VENDOR_STATUSES = {
  active: { label: 'Activo', tone: 'success' },
  inactive: { label: 'Inactivo', tone: 'neutral' },
};

/**
 * Opciones de categoría con su padre ("Infraestructura › VPS"), en orden.
 * categories: [{ id, name, parentId }]
 */
export function categoryOptions(categories = []) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return categories
    .map((c) => ({ value: c.id, label: c.parentId && byId.has(c.parentId) ? `${byId.get(c.parentId).name} › ${c.name}` : c.name }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** "NIT 900123456-7" / "CC 1020304050" / null */
export function taxIdText(party) {
  if (!party?.taxIdType || !party.taxId) return null;
  return `${party.taxIdType === 'PASSPORT' ? 'Pasaporte' : party.taxIdType} ${party.taxId}${party.taxIdDv ? `-${party.taxIdDv}` : ''}`;
}

/**
 * Importe escrito por la persona → texto decimal para la API, admitiendo signo
 * negativo (saldo inicial de una tarjeta o un sobregiro). null si no es válido.
 */
export function parseSignedMoney(value, parse) {
  const text = String(value ?? '').trim();
  const negative = text.startsWith('-');
  const parsed = parse(negative ? text.slice(1) : text);
  if (parsed === null || parsed === '') return parsed;
  return negative && !/^0+(\.0+)?$/.test(parsed) ? `-${parsed}` : parsed;
}

/** Validación de un importe de formulario (2 decimales). */
export function moneyValidator(parse, { required = false, allowNegative = false, positive = false } = {}) {
  return (value) => {
    const text = String(value ?? '').trim();
    if (!text) return required ? 'Escribe el valor' : true;
    const parsed = allowNegative ? parseSignedMoney(text, parse) : parse(text);
    if (parsed === null || (!allowNegative && text.startsWith('-'))) return 'Escribe un valor válido, por ejemplo 1.250.000,50';
    if (!/^-?\d{1,16}(\.\d{1,2})?$/.test(parsed)) return 'Máximo 2 decimales';
    if (positive && /^0+(\.0+)?$/.test(parsed)) return 'Debe ser mayor que cero';
    return true;
  };
}

/** Tipos de movimiento del extracto de una cuenta. */
export function movementLabel(movement) {
  // Fase 31: gastos personales del dueño (no son gastos del negocio).
  if (movement.source === 'withdrawal') return movement.kind === 'reversal' ? 'Anulación de retiro' : 'Retiro del dueño';
  // Fase 34: lo que se le invierte al café desde una cuenta de NexCore.
  if (movement.source === 'coffee') return movement.kind === 'reversal' ? 'Anulación de inversión NexCoffe' : 'Inversión NexCoffe';
  // Fase 35: pago a los recolectores y venta de café (entra plata).
  if (movement.source === 'coffee_payroll') return movement.kind === 'reversal' ? 'Anulación de pago a recolectores' : 'Pago a recolectores NexCoffe';
  if (movement.source === 'coffee_sale') return movement.kind === 'reversal' ? 'Anulación de venta de café' : 'Venta de café NexCoffe';
  if (movement.source === 'transfer') {
    if (movement.kind === 'reversal') return 'Anulación de traslado';
    return movement.direction === 'incoming' ? 'Traslado recibido' : 'Traslado enviado';
  }
  if (movement.kind === 'reversal') return 'Anulación de pago';
  return movement.direction === 'incoming' ? 'Recibo' : 'Egreso';
}

/** Estados de un gasto personal (retiro del dueño, Fase 31). */
export const WITHDRAWAL_STATUSES = {
  confirmed: { label: 'Registrado', tone: 'success' },
  void: { label: 'Anulado', tone: 'danger' },
};
