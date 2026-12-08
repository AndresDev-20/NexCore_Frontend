/**
 * Países que se ofrecen en los formularios (código ISO de 2 letras), con su
 * nombre en español generado por el navegador.
 */
const regionNames = new Intl.DisplayNames(['es'], { type: 'region' });

const CODES = ['CO', 'US', 'MX', 'ES', 'PE', 'EC', 'CL', 'AR', 'PA', 'VE', 'BR', 'UY', 'PY', 'BO', 'CR', 'GT', 'DO', 'CA', 'GB', 'DE', 'FR'];

export const COUNTRIES = CODES.map((code) => ({ value: code, label: `${regionNames.of(code)} (${code})` })).sort(
  (a, b) => a.label.localeCompare(b.label, 'es')
);

/** countryName('CO') → 'Colombia' */
export function countryName(code) {
  if (!code) return '';
  try {
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}
