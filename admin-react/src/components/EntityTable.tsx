import type { ColumnDefinition, SectionKey } from '../types'
import { createElement, type ReactNode } from 'react'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import { ToggleCell } from './ToggleCell'
import { ActionButton } from './ActionButton'

type EntityTableProps = {
  rows: Record<string, unknown>[]
  columns: ColumnDefinition[]
  entityIdKey: string
  currentSectionKey: SectionKey
  onEdit?: (row: Record<string, unknown>) => void
  onDelete?: (row: Record<string, unknown>) => void
  onView?: (row: Record<string, unknown>) => void
  formatValue: (value: unknown) => ReactNode
  resolveApiPath: (path: string) => string
}

export function EntityTable({
  rows,
  columns,
  entityIdKey,
  currentSectionKey,
  onEdit,
  onDelete,
  onView,
  formatValue,
  resolveApiPath,
}: EntityTableProps) {
  function renderCell(column: ColumnDefinition, row: Record<string, unknown>) {
    const value = row[column.key]

    // Si es booleano, renderizar como toggle
    if (typeof value === 'boolean') {
      return createElement(ToggleCell, { value })
    }

    if (currentSectionKey === 'miembros' && column.key === 'avatar_dir') {
      const src = String(row.avatar_dir ?? '')
      const resolvedSrc = src ? resolveApiPath(src) : ''
      return resolvedSrc ? (
        <img src={resolvedSrc} alt="Avatar" style={{ width: 32, height: 32, borderRadius: '999px', objectFit: 'cover' }} />
      ) : (
        '—'
      )
    }
    if (column.render) return column.render(row)
    return formatValue(value)
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
            <th style={{ width: 120 }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? rows.map((row, index) => {
            const id = String(row[entityIdKey] ?? index)
            return (
              <tr
                key={id}
                className={index % 2 === 0 ? 'even-row' : ''}
                onClick={onView ? () => onView(row) : undefined}
                style={onView ? { cursor: 'pointer' } : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key}>{renderCell(column, row)}</td>
                ))}
                <td className="actions-cell" onClick={(event) => event.stopPropagation()}>
                  <div className="row-actions">
                    {onView ? (
                      <ActionButton label="Ver" icon={Eye} onClick={() => onView(row)} />
                    ) : null}
                    {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={() => onEdit(row)} /> : null}
                    {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={() => onDelete(row)} /> : null}
                  </div>
                </td>
              </tr>
            )
          }) : (
            <tr>
              <td colSpan={columns.length + 1} className="empty-row">
                No hay registros para mostrar.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
