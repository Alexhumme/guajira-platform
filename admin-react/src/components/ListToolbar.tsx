import { LayoutGrid, PlusIcon, Table } from 'lucide-react'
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
}: ListToolbarProps) {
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
