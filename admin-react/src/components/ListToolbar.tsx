import { useRef, type ChangeEvent } from 'react'
import { File, Download, LayoutGrid, PlusIcon, Table, Upload, FileSpreadsheet } from 'lucide-react'
import { ActionButton } from './ActionButton'

export type ViewMode = 'table' | 'cards'
export type StatusFilter = 'all' | 'visible' | 'hidden'
export type SortKey = 'name_asc' | 'score_desc' | 'score_asc'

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
  statusFilter?: StatusFilter
  onStatusFilterChange?: (filter: StatusFilter) => void
  statusCounts?: { all: number; visible: number; hidden: number }
  /** Municipios disponibles para filtrar (nuestro modelo no tiene "categorías"). */
  municipios?: string[]
  municipioFilter?: string
  onMunicipioFilterChange?: (value: string) => void
  sort?: SortKey
  onSortChange?: (sort: SortKey) => void
}

export function ListToolbar({
  title,
  subtitle,
  query,
  onQueryChange,
  onAdd,
  canAdd = true,
  showViewToggle = false,
  viewMode = 'table',
  onViewModeChange,
  onExport,
  onImportFile,
  onDownloadTemplate,
  showFilters = false,
  statusFilter = 'all',
  onStatusFilterChange,
  statusCounts,
  municipios = [],
  municipioFilter = 'all',
  onMunicipioFilterChange,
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
              <ActionButton
                label="Ver como tabla"
                icon={Table}
                active={viewMode === 'table'}
                tooltipBelow
                onClick={() => onViewModeChange('table')}
              />
              <ActionButton
                label="Ver como tarjetas"
                icon={LayoutGrid}
                active={viewMode === 'cards'}
                tooltipBelow
                onClick={() => onViewModeChange('cards')}
              />
            </div>
          ) : null}
          {onExport ? (
            <button className="btn btn-secondary" type="button" onClick={onExport}>
              <Download size={15} /> Exportar
            </button>
          ) : null}
          <button
            className="btn btn-secondary"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={!onImportFile}
            title={onImportFile ? 'Importar registros desde Excel o CSV' : undefined}
          >
            <Upload size={15} /> Importar
          </button>
          {onDownloadTemplate ? (
            <ActionButton label="Descargar plantilla" icon={FileSpreadsheet} onClick={() => void onDownloadTemplate()} />
          ) : null}
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            style={{ display: 'none' }}
            aria-hidden="true"
            tabIndex={-1}
            onChange={(event) => void handleFileChange(event)}
          />
          <input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Buscar comunidad o municipio…"
            aria-label="Buscar"
          />
          {canAdd && onAdd ? (
            <button className="btn btn-primary" type="button" onClick={onAdd}>
              Agregar nuevo <PlusIcon />
            </button>
          ) : null}
        </div>
      </div>

      {showFilters ? (
        <div className="toolbar-filters">
          {/* Filtros por estado */}
          <div className="filter-tabs" role="group" aria-label="Filtrar por estado">
            <button
              type="button"
              className={statusFilter === 'all' ? 'filter-tab active' : 'filter-tab'}
              onClick={() => onStatusFilterChange?.('all')}
            >
              Todos <span className="filter-count">({counts.all})</span>
            </button>
            <button
              type="button"
              className={statusFilter === 'visible' ? 'filter-tab active' : 'filter-tab'}
              onClick={() => onStatusFilterChange?.('visible')}
            >
              Visibles <span className="filter-count">({counts.visible})</span>
            </button>
            <button
              type="button"
              className={statusFilter === 'hidden' ? 'filter-tab active' : 'filter-tab'}
              onClick={() => onStatusFilterChange?.('hidden')}
            >
              No visibles <span className="filter-count">({counts.hidden})</span>
            </button>
          </div>

          {/* Filtro por municipio (nuestro modelo no tiene categorías) */}
          <select
            className="filter-select"
            value={municipioFilter}
            onChange={(event) => onMunicipioFilterChange?.(event.target.value)}
            aria-label="Filtrar por municipio"
          >
            <option value="all">Todos los municipios</option>
            {municipios.map((municipio) => (
              <option key={municipio} value={municipio}>{municipio}</option>
            ))}
          </select>

          {/* Ordenanza */}
          <select
            className="filter-select"
            value={sort}
            onChange={(event) => onSortChange?.(event.target.value as SortKey)}
            aria-label="Ordenar"
          >
            <option value="name_asc">Orden: A → Z</option>
            <option value="score_desc">Mayor madurez</option>
            <option value="score_asc">Menor madurez</option>
          </select>
        </div>
      ) : null}
    </div>
  )
}
