// Utilidades de filtrado/ordenanza reutilizables por vista (columnas de la tabla).
import type { ColumnDefinition } from '../types'

export function rowName(row: Record<string, unknown>): string {
  return String(row.nombre ?? row.nombres ?? row.name ?? row.title ?? '').toLowerCase()
}

export function isRowVisible(row: Record<string, unknown>): boolean {
  const value = row.visibilidad
  if (value === null || value === undefined || value === '') return true
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value > 0
  const normalized = String(value).trim().toLowerCase()
  return !['0', 'false', 'no', 'oculto', 'no visible'].includes(normalized)
}

export function rowScore(row: Record<string, unknown>): number {
  const value = Number(row.maturity_score ?? row.score ?? NaN)
  return Number.isFinite(value) ? value : NaN
}

const NON_SORTABLE = new Set(['id', 'avatar_dir', 'media_dir', 'logo_dir', 'portada_dir'])
const NON_FILTERABLE = new Set(['id', 'avatar_dir', 'descripcion', 'media_dir', 'logo_dir', 'portada_dir'])

export function compareValues(a: unknown, b: unknown): number {
  const aEmpty = a === null || a === undefined || a === ''
  const bEmpty = b === null || b === undefined || b === ''
  if (aEmpty && bEmpty) return 0
  if (aEmpty) return 1
  if (bEmpty) return -1

  const aNum = Number(a)
  const bNum = Number(b)
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && String(a).trim() !== '' && String(b).trim() !== '') return aNum - bNum

  const aStr = String(a)
  const bStr = String(b)
  const aDate = Date.parse(aStr)
  const bDate = Date.parse(bStr)
  if (!Number.isNaN(aDate) && !Number.isNaN(bDate) && /\d/.test(aStr) && /\d/.test(bStr)) return aDate - bDate

  return aStr.toLowerCase().localeCompare(bStr.toLowerCase())
}

export function applySort(a: Record<string, unknown>, b: Record<string, unknown>, sort: string): number {
  if (!sort || sort === 'name_asc') return rowName(a).localeCompare(rowName(b))
  const [key, dir = 'asc'] = sort.split(':')
  if (!key || NON_SORTABLE.has(key)) return rowName(a).localeCompare(rowName(b))
  const cmp = compareValues(a[key], b[key])
  return dir === 'desc' ? -cmp : cmp
}

export function isFilterableColumn(key: string, rows: Record<string, unknown>[]): boolean {
  if (!key || key === 'id' || key.startsWith('id_') || NON_FILTERABLE.has(key)) return false
  const values = new Set<string>()
  let withValue = 0
  for (const row of rows) {
    const value = String(row[key] ?? '').trim().toLowerCase()
    if (value) { values.add(value); withValue += 1 }
  }
  if (values.size < 2) return false
  return values.size < withValue || values.size < rows.length
}

export function filterableColumns(columns: ColumnDefinition[], rows: Record<string, unknown>[]): ColumnDefinition[] {
  return columns.filter((column) => isFilterableColumn(column.key, rows))
}

export function distinctValues(rows: Record<string, unknown>[], key: string): string[] {
  const set = new Set<string>()
  for (const row of rows) {
    const value = String(row[key] ?? '').trim()
    if (value) set.add(value)
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b))
}

/** Búsqueda + filtro por columna + ordenanza, reutilizable. */
export function applyFilters(
  rows: Record<string, unknown>[],
  opts: { query?: string; statusFilter?: 'all' | 'visible' | 'hidden'; filterField?: string; filterValue?: string; sort?: string },
): Record<string, unknown>[] {
  const term = (opts.query ?? '').toLowerCase().trim()
  let data = rows.slice()

  if (term) data = data.filter((row) => Object.values(row).some((value) => String(value).toLowerCase().includes(term)))
  if (opts.statusFilter && opts.statusFilter !== 'all') {
    data = data.filter((row) => (opts.statusFilter === 'visible' ? isRowVisible(row) : !isRowVisible(row)))
  }
  if (opts.filterField && opts.filterField !== 'all' && opts.filterValue && opts.filterValue !== 'all') {
    data = data.filter((row) => String(row[opts.filterField!] ?? '').toLowerCase() === opts.filterValue!.toLowerCase())
  }

  const sort = opts.sort ?? 'name_asc'
  data.sort((a, b) => applySort(a, b, sort))
  return data
}
