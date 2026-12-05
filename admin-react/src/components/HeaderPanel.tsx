import type { SectionDefinition } from '../types'

type HeaderPanelProps = {
  section: SectionDefinition
  recordsCount: number
  user?: { username?: string; id_admin?: number }
  /** Cantidad de registros visibles (visibilidad). */
  visibleCount?: number
  /** Promedio de madurez cuando existe (0..max). */
  averageScore?: number | null
  /** Máximo de la escala de madurez. */
  maxScore?: number
}

export function HeaderPanel({ section, recordsCount, user, visibleCount, averageScore, maxScore = 10 }: HeaderPanelProps) {
  const total = recordsCount
  const visibles = visibleCount ?? recordsCount
  const avg = averageScore ?? null

  return (
    <header className="hero-card">
      <div className="header-left">
        <div className="hero-eyebrow-row">
          <p className="eyebrow">Panel Administrativo</p>
          <span className="status-live">Datos en vivo</span>
        </div>
        <h1>{section.label}</h1>
        <p>{section.description}</p>
        {user?.username ? <span className="sr-only">{user.username}</span> : null}
      </div>

      <div className="hero-kpis">
        <div className="kpi">
          <p>Total</p>
          <strong>{total}</strong>
        </div>
        <div className="kpi kpi-ok">
          <p>Visibles</p>
          <strong>{visibles}</strong>
        </div>
        <div className="kpi">
          <p>Promedio</p>
          <strong>
            {avg == null ? '—' : avg.toFixed(1)}
            {avg == null ? null : <span>/{maxScore}</span>}
          </strong>
        </div>
      </div>
    </header>
  )
}
