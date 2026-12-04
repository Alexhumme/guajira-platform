import type { ReactNode } from 'react'

/**
 * ToggleCell: renderiza un valor booleano como un interruptor (toggle) visual.
 * Puede usarse tanto en tablas (solo lectura visual) como en formularios (interactivo).
 */
type ToggleCellProps = {
  value?: boolean | null
  onChange?: (checked: boolean) => void
  size?: 'sm' | 'md'
  label?: string
}

export function ToggleCell({
  value = false,
  onChange,
  size = 'md',
  label,
}: ToggleCellProps): ReactNode {
  const checked = Boolean(value)
  const isDisabled = !onChange

  return (
    <span className="toggle-cell">
      <input
        type="checkbox"
        className="toggle-checkbox"
        checked={checked}
        onChange={(e) => onChange && onChange(e.target.checked)}
        disabled={isDisabled}
        aria-checked={checked}
      />
      <span className="toggle-slider" />
      {label && <span className="toggle-label">{label}</span>}
    </span>
  )
}
