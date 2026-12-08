/**
 * Dígito de verificación del NIT colombiano (algoritmo DIAN, módulo 11).
 * Mismo algoritmo que el backend (Backend/src/utils/nit.js): aquí solo sirve
 * para ayudar mientras se escribe; quien valida es el servidor.
 */
const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

export function nitCheckDigit(nit) {
  const digits = String(nit ?? '').replace(/\D/g, '');
  if (digits.length < 3 || digits.length > WEIGHTS.length) return null;
  const sum = [...digits]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * WEIGHTS[index], 0);
  const remainder = sum % 11;
  return String(remainder > 1 ? 11 - remainder : remainder);
}
