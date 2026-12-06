import { useMemo, useState, type ReactNode } from 'react'
import type { ColumnDefinition } from '../types'
import { ListToolbar, type StatusFilter } from './ListToolbar'
import { applyFilters, distinctValues, filterableColumns } from '../lib/filters'

type FilterableListProps = {
  rows: Record<string, unknown>[]
  columns?: ColumnDefinition[]
  sectionKey?: string
  title?: string
  subtitle?: string
  renderItem: (row: Record<string, unknown>, index: number) => ReactNode
  emptyMessage?: string
  /** Botón "Agregar nuevo" en la toolbar. */
  canAdd?: boolean
  onAdd?: () => void
}

/** Lista reutilizable con búsqueda + filtro por columna + ordenanza. */
export function FilterableList({ rows, columns = [], sectionKey, title = '', subtitle = '', renderItem, emptyMessage = 'No hay registros.', canAdd = false, onAdd }: FilterableListProps) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [filterField, setFilterField] = useState('all')
  const [filterValue, setFilterValue] = useState('all')
  const [sort, setSort] = useState('name_asc')

  const hasVisibilityFilter = useMemo(() => rows.some((row) => row.visibilidad !== undefined && row.visibilidad !== null), [rows])
  const filterableFields = useMemo(() => filterableColumns(columns, rows), [columns, rows])
  const filterValues = useMemo(() => (filterField === 'all' ? [] : distinctValues(rows, filterField)), [rows, filterField])
  const statusCounts = useMemo(() => {
    const visible = rows.filter((row) => (row.visibilidad === undefined || row.visibilidad === null ? true : Number(row.visibilidad) > 0)).length
    return { all: rows.length, visible, hidden: rows.length - visible }
  }, [rows])

  const filtered = useMemo(() => applyFilters(rows, { query, statusFilter, filterField, filterValue, sort }), [rows, query, statusFilter, filterField, filterValue, sort])

  return (
    <div className="filterable-list">
      <ListToolbar
        title={title}
        subtitle={subtitle}
        query={query}
        onQueryChange={setQuery}
        canAdd={canAdd}
        onAdd={onAdd}
        showFilters
        columns={columns}
        sectionKey={sectionKey}
        hasVisibilityFilter={hasVisibilityFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusCounts={statusCounts}
        filterableFields={filterableFields}
        filterField={filterField}
        onFilterFieldChange={(value) => { setFilterField(value); setFilterValue('all') }}
        filterValues={filterValues}
        filterValue={filterValue}
        onFilterValueChange={setFilterValue}
        sort={sort}
        onSortChange={setSort}
      />
      <div className="filterable-list-body">
        {filtered.length ? filtered.map((row, index) => renderItem(row, index)) : <div className="empty-state">{emptyMessage}</div>}
      </div>
    </div>
  )
}
