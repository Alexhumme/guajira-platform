// Interpreta fechas sin desfase de zona horaria: 'YYYY-MM-DD' (o el inicio
// de un ISO UTC) se toma al mediodía local para no retroceder un día.
function parseLocalDate(value: unknown): Date | null {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  const datePart = /^(\d{4}-\d{2}-\d{2})/.exec(raw)
  const date = datePart ? new Date(`${datePart[1]}T12:00:00`) : new Date(raw)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value?: string | null) {
  if (!value) return '—'
  const date = parseLocalDate(value)
  if (!date) return value
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function formatDateLong(value: unknown): string {
  const date = parseLocalDate(value)
  if (!date) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatCurrency(value: unknown) {
  const amount = Number(value || 0)
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(amount)
}

export function formatValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (typeof value === 'number') {
    return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(value)
  }
  return String(value)
}
