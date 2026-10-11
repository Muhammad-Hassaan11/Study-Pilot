// Percentages are stored as decimal strings; blank is distinct from zero.
export function validRequirement(value: unknown): value is string {
  return typeof value === 'string' && (value === '' || (/^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) <= 100));
}
export function requirementUnits(value: string | undefined): number | null {
  if (!validRequirement(value) || value === '') return null;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
