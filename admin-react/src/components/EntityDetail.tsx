import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Pencil, Trash2, X, ChevronLeft } from 'lucide-react'
import { ActionButton } from './ActionButton'

/** Tab genérica de una vista de detalle. */
export type DetailTab = {
  id: string
  label: string
  icon?: LucideIcon
  count?: number
  render: () => ReactNode
}

export type EntityDetailProps = {
  title: string
  subtitle?: string
  leading?: ReactNode
  /** Acciones extra además de editar/eliminar. */
  actions?: ReactNode
  tabs?: DetailTab[]
  activeTab?: string
  onTabChange?: (id: string) => void
  onClose?: () => void
  /** Volver atrás. */
  onBack?: () => void
  onEdit?: () => void
  onDelete?: () => void
  /** Contenido sin tabs (alternativa a `tabs`). */
  children?: ReactNode
}

/**
 * Modelo de vista de detalle escalable, reutilizable en cualquier vista:
 * encabezado + acciones (editar/eliminar/cerrar) + tabs.
 */
export function EntityDetail({
  title,
  subtitle,
  leading,
  actions,
  tabs = [],
  activeTab,
  onTabChange,
  onClose,
  onBack,
  onEdit,
  onDelete,
  children,
}: EntityDetailProps) {
  const current = tabs.length ? (tabs.find((tab) => tab.id === activeTab) ?? tabs[0]) : null

  return (
    <div className="entity-detail panel-card">
      <header className="entity-detail-header">
        <div className="entity-detail-heading">
          {onBack ? <ActionButton label="Volver" icon={ChevronLeft} onClick={onBack} /> : null}
          {leading}
          <div className="entity-detail-titles">
            <h2>{title}</h2>
            {subtitle ? <p className="muted">{subtitle}</p> : null}
          </div>
        </div>
        <div className="entity-detail-actions">
          {actions}
          {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={onEdit} /> : null}
          {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={onDelete} /> : null}
          {onClose ? <ActionButton label="Cerrar" icon={X} onClick={onClose} /> : null}
        </div>
      </header>

      {tabs.length ? (
        <nav className="entity-detail-tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={current?.id === tab.id}
              className={`entity-detail-tab ${current?.id === tab.id ? 'active' : ''}`}
              onClick={() => onTabChange?.(tab.id)}
            >
              {tab.icon ? <tab.icon size={15} /> : null}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? <span className="entity-detail-tab-count">{tab.count}</span> : null}
            </button>
          ))}
        </nav>
      ) : null}

      <div className="entity-detail-body" role="tabpanel">
        {current ? current.render() : children}
      </div>
    </div>
  )
}
