import { useRef, type ChangeEvent } from 'react'
import { Download, LayoutGrid, PlusIcon, Table, Upload, FileSpreadsheet } from 'lucide-react'
import { ActionButton } from './ActionButton'
import { formatCurrency } from '../lib/utils'
import type { ColumnDefinition } from '../types'

export type ViewMode = 'table' | 'cards'
export type StatusFilter = 'all' | 'visible' | 'hidden'
/** `name_asc` (A→Z) o `${key}:asc` / `${key}:desc` por columna. */
export type SortKey = string

type ListToolbarProps = {
  title: string
  subtitle: string
  query: string
  onQueryChange: (value: string) => void
  onAdd?: () => void
  canAdd?: boolean
  /** Muestra el interruptor tabla/tarjetas (secciones con vista de tarjetas) */
  showViewToggle?: boolean
  viewMode?: ViewMode
  onViewModeChange?: (mode: ViewMode) => void
  /** Exporta las filas filtradas de la tabla a un archivo CSV */
  onExport?: () => void
  /** Recibe el archivo seleccionado para importar (CSV/Excel) */
  onImportFile?: (file: File) => void | Promise<void>
  /** Genera y descarga la plantilla Excel con las columnas para importar */
  onDownloadTemplate?: () => void | Promise<void>

  /** Filtros y ordenanza */
  showFilters?: boolean
  /** Columnas de ESTA vista: determinan qué filtros y ordenanzas se ofrecen. */
  columns?: ColumnDefinition[]
  /** Clave de sección (p. ej. `monitoring`) para opciones específicas. */
  sectionKey?: string
  /** Filtro por estado (solo si existe columna `visibilidad`). */
  hasVisibilityFilter?: boolean
  statusFilter?: StatusFilter
  onStatusFilterChange?: (filter: StatusFilter) => void
  statusCounts?: { all: number; visible: number; hidden: number }
  /** Campos por los que se puede filtrar (derivados de las columnas). */
  filterableFields?: ColumnDefinition[]
  filterField?: string
  onFilterFieldChange?: (value: string) => void
  /** Valores disponibles para `filterField`. */
  filterValues?: string[]
  filterValue?: string
  onFilterValueChange?: (value: string) => void
  /** Precio máximo para productos. `null` = sin límite. */
  priceMax?: number | null
  maxPrice?: number
  onPriceMaxChange?: (value: number | null) => void
  sort?: SortKey
  onSortChange?: (sort: SortKey) => void
}

/** Ordenanza genérica por columna. */
function columnLabel(col: ColumnDefinition): string {
  return col.label || col.key
}

export function ListToolbar({
  title,
  subtitle,
  query,
  onQueryChange,
  onAdd,
  canAdd = true,
  showViewToggle = false,
  viewMode = 'cards',
  onViewModeChange,
  onExport,
  onImportFile,
  onDownloadTemplate,
  showFilters = false,
  columns = [],
  sectionKey,
  hasVisibilityFilter = false,
  statusFilter = 'all',
  onStatusFilterChange,
  statusCounts,
  filterableFields = [],
  filterField = 'all',
  onFilterFieldChange,
  filterValues = [],
  filterValue = 'all',
  onFilterValueChange,
  priceMax = null,
  maxPrice = 0,
  onPriceMaxChange,
  sort = 'name_asc',
  onSortChange,
}: ListToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!onImportFile) return
    await onImportFile(file)
  }

  const counts = statusCounts ?? { all: 0, visible: 0, hidden: 0 }

  // Ordenanza derivada de las columnas de ESTA vista.
  const sortableColumns = columns.filter((c) => c.key && c.key !== 'id' && !c.key.startsWith('id_') && c.key !== 'maturity_score' && c.key !== 'avatar_dir')
  const isMonitoring = sectionKey === 'monitoring'
  // Solo monitoreo ordena por madurez.
  const maturitySorts = isMonitoring
    ? [
        { value: 'maturity_score:desc', label: 'Mayor madurez' },
        { value: 'maturity_score:asc', label: 'Menor madurez' },
      ]
    : []

  return (
    <div className="panel-toolbar">
      <div className="panel-toolbar-main">
        <div className="panel-toolbar-left">
          <h3>{title}</h3>
          <p className="panel-subtitle">{subtitle}</p>
        </div>

        <div className="toolbar-actions">
          {showViewToggle && onViewModeChange ? (
            <div className="view-toggle" role="group" aria-label="Modo de visualización">
              <ActionButton label="Ver como tarjetas" icon={LayoutGrid} active={viewMode === 'cards'} tooltipBelow onClick={() => onViewModeChange('cards')} />
              <ActionButton label="Ver como tabla" icon={Table} active={viewMode === 'table'} tooltipBelow onClick={() => onViewModeChange('table')} />
            </div>
          ) : null}
          {onExport ? (
            <button className="btn btn-secondary" type="button" onClick={onExport}>
              <Download size={15} /> Exportar
            </button>
          ) : null}
          {onImportFile ? (
            <>
              <button className="btn btn-secondary" type="button" onClick={() => fileInputRef.current?.click()} title="Importar registros desde Excel o CSV">
                <Upload size={15} /> Importar
              </button>
              <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: 'none' }} aria-hidden="true" tabIndex={-1} onChange={(event) => void handleFileChange(event)} />
            </>
          ) : null}
          {onDownloadTemplate ? <ActionButton label="Descargar plantilla" icon={FileSpreadsheet} onClick={() => void onDownloadTemplate()} /> : null}
          <input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Buscar en los registros…" aria-label="Buscar" />
          {canAdd && onAdd ? (
            <button className="btn btn-primary" type="button" onClick={onAdd}>
              Agregar nuevo <PlusIcon />
            </button>
          ) : null}
        </div>
      </div>

      {showFilters ? (
        <div className="toolbar-filters">
          {/* Filtro por estado (solo si la tabla tiene columna `visibilidad`) */}
          {hasVisibilityFilter ? (
            <div className="filter-tabs" role="group" aria-label="Filtrar por estado">
              <button type="button" className={statusFilter === 'all' ? 'filter-tab active' : 'filter-tab'} onClick={() => onStatusFilterChange?.('all')}>
                Todos <span className="filter-count">({counts.all})</span>
              </button>
              <button type="button" className={statusFilter === 'visible' ? 'filter-tab active' : 'filter-tab'} onClick={() => onStatusFilterChange?.('visible')}>
                Visibles <span className="filter-count">({counts.visible})</span>
              </button>
              <button type="button" className={statusFilter === 'hidden' ? 'filter-tab active' : 'filter-tab'} onClick={() => onStatusFilterChange?.('hidden')}>
                No visibles <span className="filter-count">({counts.hidden})</span>
              </button>
            </div>
          ) : null}

          {/* Filtrar por una columna de ESTA vista */}
          {filterableFields.length ? (
            <>
              <select className="filter-select" value={filterField} onChange={(event) => onFilterFieldChange?.(event.target.value)} aria-label="Filtrar por columna">
                <option value="all">Filtrar por…</option>
                {filterableFields.map((field) => (
                  <option key={field.key} value={field.key}>{columnLabel(field)}</option>
                ))}
              </select>
              {filterField !== 'all' ? (
                <select className="filter-select" value={filterValue} onChange={(event) => onFilterValueChange?.(event.target.value)} aria-label="Valor del filtro">
                  <option value="all">Todos</option>
                  {filterValues.map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              ) : null}
            </>
          ) : null}

          {sectionKey === 'productos' ? (
            <div className="price-filter">
              <label className="block">
                <span className="price-filter-label">Precio máximo: {formatCurrency(priceMax ?? maxPrice)}</span>
                <input
                  type="range"
                  min={0}
                  max={maxPrice}
                  step={1000}
                  value={priceMax ?? maxPrice}
                  onChange={(event) => onPriceMaxChange?.(Number(event.target.value))}
                  aria-label="Filtrar por precio máximo"
                />
              </label>
            </div>
          ) : null}

          {/* Ordenanza por columna de ESTA vista */}
          <select className="filter-select" value={sort} onChange={(event) => onSortChange?.(event.target.value)} aria-label="Ordenar">
            <option value="name_asc">Orden: A → Z</option>
            {sortableColumns.map((col) => (
              <optgroup key={col.key} label={columnLabel(col)}>
                <option value={`${col.key}:asc`}>{columnLabel(col)}: A → Z</option>
                <option value={`${col.key}:desc`}>{columnLabel(col)}: Z → A</option>
              </optgroup>
            ))}
            {maturitySorts.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  )
}
