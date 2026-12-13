export function csvCell(value: string, formulaSafe = true): string {
  const dangerousFormula = /^[\\t\\r\\n ]*[=+@]/.test(value) || (formulaSafe && /^[\\t\\r\\n ]*-/.test(value));
  const safeValue = dangerousFormula ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}
