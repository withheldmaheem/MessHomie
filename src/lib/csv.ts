export function csvCell(value: string, formulaSafe = true): string {
  const dangerousFormula = /^[\\s]*[=+@]/.test(value) || (formulaSafe && /^[\\s]*-/.test(value));
  const safeValue = dangerousFormula ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}
