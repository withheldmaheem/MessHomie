export function csvCell(value: string, formulaSafe = true): string {
  const trimmed = value.trimStart();
  const dangerousFormula = /^[=+@]/.test(trimmed) || (formulaSafe && /^-/.test(trimmed));
  const safeValue = dangerousFormula ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}
