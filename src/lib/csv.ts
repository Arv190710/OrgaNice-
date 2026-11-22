export function escapeCsvCell(value: string | number) {
  let text = String(value);
  // Quoting alone does not prevent spreadsheet formula execution.
  if (typeof value === 'string' && /^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
