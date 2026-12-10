/** CSV writing (RFC 4180) for exports that open safely in spreadsheet apps. */

export type CsvCell = string | number | null;

/**
 * Quotes a cell when it holds a comma, quote or line break. Text that a spreadsheet would
 * run as a formula (=, +, -, @, tab, carriage return) is prefixed with an apostrophe;
 * numbers are written as plain numbers.
 */
export function csvCell(value: CsvCell): string {
  if (value === null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Saves `content` as a file through a temporary link. */
export function downloadText(filename: string, content: string, type = 'text/csv') {
  // The byte order mark makes Excel read the file as UTF-8 (for "·" and "–").
  const blob = new Blob(['\uFEFF', content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download after the click returns.
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
