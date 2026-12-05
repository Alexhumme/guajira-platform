// Utilidades de exportacion/importacion de datos (CSV) para las tablas del admin.

export type CsvColumn = {
  key: string
  label: string
}

function escapeCsvValue(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value)
  const normalized = raw.trim()
  if (typeof value === 'boolean') {
    return normalized ? 'Sí' : 'No'
  }
  if (/[",\n\r]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`
  }
  return normalized
}

/** Serializa una lista de filas (objetos) a CSV usando las columnas indicadas. */
export function toCsv(columns: CsvColumn[], rows: Record<string, unknown>[]): string {
  const lines = [columns.map((column) => escapeCsvValue(column.label)).join(',')]

  for (const row of rows) {
    const values = columns.map((column) => escapeCsvValue(row[column.key]))
    lines.push(values.join(','))
  }

  // El CRLF final es parte del formato CSV
  return `${lines.join('\r\n')}\r\n`
}

/** Dispara la descarga de un archivo de texto en el navegador. */
export function downloadTextFile(filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
