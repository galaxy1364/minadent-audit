/**
 * csvExport.ts — Safe UTF-8 BOM CSV & Excel Export Utility (CWE-1236 Protected)
 *
 * 1. Neutralizes Excel/LibreOffice formula-injection prefixes (=, +, -, @, \t, \r)
 *    even after optional leading spaces so malicious patient/note text can never
 *    execute spreadsheet commands upon opening.
 * 2. Prepends UTF-8 BOM (\uFEFF) so Microsoft Excel renders Persian RTL text cleanly.
 */

const FORMULA_PREFIX_RE = /^[\s]*[=+\-@\t\r]/

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = String(value).replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ')
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`
  }
  return text.replace(/"/g, '""')
}

export function formatCsvRow(cells: unknown[]): string {
  return cells.map((cell) => `"${sanitizeCsvCell(cell)}"`).join(',')
}

export function buildUtf8BomCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = formatCsvRow(headers)
  const bodyLines = rows.map((r) => formatCsvRow(r))
  return `\uFEFF${[headerLine, ...bodyLines].join('\n')}`
}

export function downloadUtf8BomCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const csv = buildUtf8BomCsv(headers, rows)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
