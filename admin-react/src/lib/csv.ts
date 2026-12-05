// Utilidades de exportacion/importacion de datos (CSV) para las tablas del admin.

export type CsvColumn = {
  key: string
  label: string
}

function escapeCsvValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (value === null || value === undefined) return ''
  if (typeof value === 'number') {
    // Enteros se emiten en notación decimal (evita notación científica tipo 1e+21)
    const integerValue = Number.isInteger(value) ? value : Number(value.toFixed(6))
    const asString = String(integerValue)
    const normalized = /e/i.test(asString) ? String(BigInt(Math.round(integerValue))) : asString
    return normalized
  }
  const raw = String(value).trim()
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`
  }
  return raw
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
