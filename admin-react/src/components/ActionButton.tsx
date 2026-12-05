import type { LucideIcon } from 'lucide-react'

type ActionButtonProps = {
  /** Nombre de la acción; se muestra en el tooltip al hacer hover */
  label: string
  icon: LucideIcon
  onClick: () => void
  /** Estilo visual: destructivo para eliminar */
  variant?: 'default' | 'destructive'
  /** Estado activo (para los interruptores de la toolbar) */
  active?: boolean
  /** Muestra el tooltip debajo del botón (toolbar) en vez de encima */
  tooltipBelow?: boolean
  disabled?: boolean
}

export function ActionButton({
  label,
  icon: Icon,
  onClick,
  variant = 'default',
  active = false,
  tooltipBelow = false,
  disabled,
}: ActionButtonProps) {
  const classes = [
    'icon-btn',
    variant === 'destructive' ? 'icon-btn-destructive' : '',
    active ? 'icon-btn-active' : '',
    tooltipBelow ? 'icon-btn-below' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label={label}
      data-tooltip={label}
      disabled={disabled}
    >
      <Icon size={16} />
    </button>
  )
}
