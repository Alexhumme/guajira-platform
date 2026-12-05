// Lectura de archivos (Excel .xlsx/.xls o CSV) a filas de registros,
// usando la libreria SheetJS (xlsx) cargada de forma diferida.

import type { SectionDefinition } from '../types'

export async function readSpreadsheetRows(file: File): Promise<Record<string, unknown>[]> {
  const XLSX = await import('xlsx')
  const buffer = new Uint8Array(await file.arrayBuffer())
  let grid: unknown[][] = []

  const lowerName = file.name.toLowerCase()
  if (lowerName.endsWith('.csv')) {
    const text = new TextDecoder('utf-8').decode(buffer)
    const workbook = XLSX.read(text, { type: 'string', format: 'csv' }) as XLSX.WorkBook
    const worksheet = workbook.Sheets[workbook.SheetNames[0]]
    grid = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' })
  } else {
    const workbook = XLSX.read(buffer, { type: 'array' }) as XLSX.WorkBook
    const worksheet = workbook.Sheets[workbook.SheetNames[0]]
    grid = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' })
  }

  if (!Array.isArray(grid) || grid.length === 0) return []

  const headers = (grid[0] ?? []).map((cell) => String(cell ?? '').trim()).filter(Boolean)
  const rows: Record<string, unknown>[] = []

  for (let index = 1; index < grid.length; index += 1) {
    const row = grid[index] ?? []
    const record: Record<string, unknown> = {}
    headers.forEach((header, columnIndex) => {
      record[header] = row[columnIndex] ?? ''
    })

    const isEmpty = Object.values(record).every((value) => value === null || value === undefined || String(value).trim() === '')
    if (isEmpty) continue

    rows.push(record)
  }

  return rows
}

/**
 * Genera y descarga una plantilla en Excel para la sección indicada,
 * con las columnas (campos del formulario) listas para llenar con los datos
 * que se quieren importar.
 */
export async function downloadImportTemplate(section: Pick<SectionDefinition, 'key' | 'formFields'>) {
  const XLSX = await import('xlsx')
  const workbook = new XLSX.Workbook()
  const worksheet = workbook.addWorksheet('Datos')

  const fields = section.formFields.filter((field) => field.type !== 'media' && field.type !== 'subcrud')
  const headerRow = fields.map((field) => field.label)
  worksheet.addRow(headerRow)

  fields.forEach((field, index) => {
    worksheet.getColumn(index + 1).width = Math.max(16, String(field.label).length + 4)
  })

  const data = (await (workbook.xlsx as unknown as { writeBuffer: () => Promise<ArrayBuffer> }).writeBuffer()) as ArrayBuffer
  const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${section.key}-plantilla.xlsx`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
