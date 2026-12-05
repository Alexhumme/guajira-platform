import { useRef, type ChangeEvent } from 'react'
import { File, Download, LayoutGrid, PlusIcon, Table, Upload, FileSpreadsheet } from 'lucide-react'
import { ActionButton } from './ActionButton'

export type ViewMode = 'table' | 'cards'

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
}: ListToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!onImportFile) return
    await onImportFile(file)
  }

  return (
    <div className="panel-toolbar">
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
          placeholder="Buscar en los registros…"
          aria-label="Buscar"
        />
        {canAdd && onAdd ? (
          <button className="btn btn-primary" type="button" onClick={onAdd}>
            Agregar nuevo <PlusIcon />
          </button>
        ) : null}
      </div>
    </div>
  )
}
