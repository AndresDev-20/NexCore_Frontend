/** Textos en español de los valores que maneja la API de colaboradores. */

export const EMPLOYMENT_TYPES = [
  { value: 'employee', label: 'Empleado' },
  { value: 'contractor', label: 'Contratista' },
  { value: 'freelance', label: 'Freelance' },
];

export const DOCUMENT_TYPES = [
  { value: 'CC', label: 'Cédula de ciudadanía' },
  { value: 'CE', label: 'Cédula de extranjería' },
  { value: 'NIT', label: 'NIT' },
  { value: 'PASSPORT', label: 'Pasaporte' },
  { value: 'OTHER', label: 'Otro' },
];

export function employmentLabel(value) {
  return EMPLOYMENT_TYPES.find((type) => type.value === value)?.label ?? value;
}

export function documentShortLabel(type) {
  return type === 'PASSPORT' ? 'Pasaporte' : type === 'OTHER' ? 'Doc.' : type;
}
