import { useEffect, useState } from 'react'
import { Loader2, Check, X, Image as ImageIcon, FileText, ShoppingCart, Compass, Share2, Users, MapPin, Globe, Pencil, Trash2, ChevronLeft, ArrowRight } from 'lucide-react'
import { ActionButton } from './ActionButton'
import { MonitoringDetail } from './MonitoringDetail'
import { readJson, resolveApiPath } from '../lib/api'

type MaturityLevel = { label: string; color: string }

type MonitoringDetail = {
  profile: {
    id_comunidad: number | string
    nombre: string
    logo_dir?: string | null
    portada_dir?: string | null
    descripcion?: string | null
    numero_contacto?: string | null
    direccion?: string | null
    municipio?: string
    departamento?: string
    fecha_registro?: string
    visibilidad?: number | boolean | null
  }
  media?: { id_comunidad_media: string; media_dir: string }[]
  posts?: { id: string; descripcion: string; likes: number; fecha: string; miembro: string }[]
  productos?: { id: string; nombre: string; precio: number; descripcion?: string; miembro: string }[]
  rutas?: { id: string; nombre: string; descripcion?: string; duracion?: string; distancia?: string; dificultad?: string; tipo_experiencia?: string; portada?: string | null }[]
  redes?: { id: string; red_social: string; usuario?: string; link?: string }[]
  asociaciones?: { id: number; nombre: string; acronimo?: string }[]
  miembros?: { id: string | number; nombre: string; cedula?: string; contacto?: string; correo?: string; rol: string; estado?: string; es_lider: boolean }[]
  gender: { masculino: number; femenino: number; otros: number; sin_genero: number; total: number }
  counts: { miembros: number; fotos: number; redes: number; posts: number; productos: number; rutas: number }
  maturity: {
    score: number
    maxScore: number
    level: MaturityLevel
    indicators: { key: string; label: string; ok: boolean }[]
  }
}

type MonitoringViewProps = {
  rows: Record<string, unknown>[]
  emptyMessage: string
  onView?: (row: Record<string, unknown>) => void
  onEdit?: (row: Record<string, unknown>) => void
  onDelete?: (row: Record<string, unknown>) => void
  /** Recibe el criterio que falla; con contexto de la comunidad seleccionada. */
  onCriterion?: (key: string, context?: { comunidadId?: string; comunidadNombre?: string; row?: Record<string, unknown> }) => void
  /** Abre directamente el detalle de esta comunidad. */
  initialSelectedId?: string | number | null
  /** Se llama al cerrar/volver del detalle. */
  onClose?: () => void
  /** Renderiza solo el detalle (sin grilla). */
  detailOnly?: boolean
  /** Abre la vista detalle del miembro (Ver ficha). */
  onViewMember?: (row: Record<string, unknown>) => void
  /** Click en asociación vinculada → vista detalle de asociación. */
  onAssociationClick?: (associationId: string | number, associationName: string) => void
  /** Clave de recarga: al cambiar, re-carga el detalle. */
  refreshKey?: number | string
}

const MAX_MATURITY = 10

function MonitoringRing({ score, maxScore, color }: { score: number; maxScore: number; color: string }) {
  const radius = 30
  const circumference = 2 * Math.PI * radius
  const progress = maxScore > 0 ? Math.min(1, score / maxScore) : 0
  const offset = circumference * (1 - progress)

  return (
    <div className="monitoring-ring-wrap">
      <svg className="monitoring-ring" viewBox="0 0 72 72" width="72" height="72" role="img" aria-label={`Progreso ${score} de ${maxScore}`}>
        <circle className="monitoring-ring-track" cx="36" cy="36" r={radius} fill="none" stroke="var(--color-sand)" strokeWidth="7" />
        <circle
          className="monitoring-ring-value"
          cx="36"
          cy="36"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 36 36)"
          style={{ transition: 'stroke-dashoffset 0.4s ease' }}
        />
      </svg>
      <div className="monitoring-ring-center">
        <strong>{score}</strong>
        <span>/{maxScore}</span>
      </div>
    </div>
  )
}

function MonitoringCard({ row, onSelect }: { row: Record<string, unknown>; onSelect: (id: string | number) => void }) {
  const score = Number(row.maturity_score ?? 0)
  const rawLevel = row.maturity_level as MaturityLevel | undefined
  const maxScore = Number((rawLevel as Record<string, unknown> | undefined)?.maxScore) || MAX_MATURITY
  const satisfied = Number.isFinite(score) ? score : 0
  const pct = Math.round((satisfied / (maxScore || 1)) * 100)
  const remaining = Math.max(0, maxScore - satisfied)
  const progressColor = satisfied === 0 ? 'seg-empty' : satisfied <= 3 ? 'seg-crimson' : satisfied <= 6 ? 'seg-amber' : 'seg-emerald'
  const logo = String(row.logo_dir ?? '')
  const initials = String(row.nombre ?? '').trim().charAt(0).toUpperCase() || 'C'
  const municipio = String(row.municipio ?? '')
  const visibilidad = Number(row.visibilidad ?? 1) > 0
  const miembros = Number(row.miembro_count ?? 0) || 0

  return (
    <article
      className="monitoring-card"
      onClick={() => onSelect(row.id_comunidad)}
      onKeyDown={(event) => { if (event.key === 'Enter') onSelect(row.id_comunidad) }}
      tabIndex={0}
      role="button"
      aria-label={`Ver detalle de madurez de la comunidad ${String(row.nombre ?? '')}`}
    >
      {/* Cabecera: comunidad + municipio; logo en lugar del badge de categoría */}
      <div className="monitoring-card-header">
        <div className="monitoring-card-meta">
          <h4 className="monitoring-card-name">{String(row.nombre ?? '')}</h4>
          <p className="monitoring-card-municipio"><MapPin size={12} /> <span>{municipio}</span></p>
          <p className="monitoring-card-members"><Users size={12} /> <span>{miembros} {miembros === 1 ? 'miembro' : 'miembros'}</span></p>
        </div>
        <span className="monitoring-card-logo" aria-label="Logo de la comunidad">
          {logo ? <img src={resolveApiPath(logo)} alt={`Logo de ${String(row.nombre ?? '')}`} /> : <span>{initials}</span>}
        </span>
      </div>

      {/* Cuerpo: indicador único de madurez */}
      <div className="monitoring-card-body">
        <div className="monitoring-card-maturity-head">
          <span>Madurez de marca</span>
          <div className="monitoring-card-maturity-value">
            <strong>{satisfied}/{maxScore}</strong>
            <span>criterios ({pct}%)</span>
          </div>
        </div>
        <div className="monitoring-segments" role="progressbar" aria-valuenow={satisfied} aria-valuemin={0} aria-valuemax={maxScore}>
          {Array.from({ length: maxScore }).map((_, i) => (
            <span key={i} className={`seg ${i < satisfied ? progressColor : 'seg-idle'}`} />
          ))}
        </div>
        <p className="monitoring-card-hint">
          {satisfied >= maxScore
            ? <span className="hint-ok">✓ Perfil completo y validado</span>
            : <>Faltan <strong>{remaining}</strong> {remaining === 1 ? 'criterio' : 'criterios'} para completar</>}
        </p>
      </div>

      {/* Pie: estado + acción */}
      <div className="monitoring-card-footer">
        <span className={`maturity-badge ${visibilidad ? '' : 'is-hidden'}`}>{visibilidad ? 'Visible' : 'No visible'}</span>
        <span className="monitoring-card-action">Evaluar criterios <ArrowRight size={14} /></span>
      </div>
    </article>
  )
}

// Vista de monitoreo: grilla de tarjetas de madurez y detalle de comunidad.
export function MonitoringView({
  rows,
  emptyMessage,
  onView,
  onEdit,
  onDelete,
  onCriterion,
  initialSelectedId = null,
  onClose,
  detailOnly = false,
  onViewMember,
  onAssociationClick,
  refreshKey,
}: MonitoringViewProps) {
  const [selectedId, setSelectedId] = useState<string | number | null>(initialSelectedId)
  const [detail, setDetail] = useState<MonitoringDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)


  useEffect(() => {
    if (selectedId === null) {
      setDetail(null)
      setDetailError(null)
      return
    }

    let isMounted = true
    setDetailLoading(true)
    setDetailError(null)

    readJson<MonitoringDetail>(`/api/monitoring/comunidades/${selectedId}`)
      .then((data) => { if (isMounted) setDetail(data) })
      .catch((err) => { if (isMounted) setDetailError(err instanceof Error ? err.message : 'No se pudo cargar el detalle') })
      .finally(() => { if (isMounted) setDetailLoading(false) })

    return () => { isMounted = false }
  }, [selectedId, rows, refreshKey])

  const selectedRow = selectedId === null ? undefined : rows.find((candidate) => String(candidate.id_comunidad ?? '') === String(selectedId))

  function closeDetail() {
    setSelectedId(null)
    onClose?.()
  }

  return (
    <div className="monitoring-layout">
      {selectedId === null ? (
        detailOnly ? (
          <div className="empty-state">Selecciona una comunidad.</div>
        ) : (
          <div className="cards-grid">
            {rows.length ? (
              rows.map((row, index) => (
                <MonitoringCard key={String(row.id_comunidad ?? index)} row={row} onSelect={setSelectedId} />
              ))
            ) : (
              <div className="empty-state">{emptyMessage}</div>
            )}
          </div>
        )
      ) : detailLoading ? (
        <div className="empty-state">
          <Loader2 className="spin" size={18} /> Cargando detalle…
        </div>
      ) : detailError ? (
          <div className="empty-state">
            <p className="auth-error">{detailError}</p>
            <button type="button" className="btn btn-secondary" onClick={closeDetail}>Volver</button>
          </div>
        ) : detail ? (
          <MonitoringDetail
              detail={detail}
              row={selectedRow}
              onCriterion={onCriterion}
              onEdit={onEdit ? (row) => onEdit(row) : undefined}
              onDelete={onDelete ? (row) => onDelete(row) : undefined}
              onView={onView}
              onClose={closeDetail}
              onViewMember={onViewMember}
              onAssociationClick={onAssociationClick}
            />
        ) : null}
    </div>
  )
}

function selectedRowScore(rows: Record<string, unknown>[], selectedId: string | number | null): number {
  if (selectedId === null) return 0
  const row = rows.find((item) => String(item.id_comunidad ?? '') === String(selectedId))
  return Number(row?.maturity_score ?? 0)
}
