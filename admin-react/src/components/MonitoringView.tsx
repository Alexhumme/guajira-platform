import { useEffect, useState } from 'react'
import { Loader2, Check, X, Image as ImageIcon, FileText, ShoppingCart, Compass, Share2, Users, MapPin, Globe, Pencil, Trash2, ChevronLeft, ArrowRight } from 'lucide-react'
import { ActionButton } from './ActionButton'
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
}: MonitoringViewProps) {
  const [selectedId, setSelectedId] = useState<string | number | null>(initialSelectedId)
  const [detail, setDetail] = useState<MonitoringDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [memberPage, setMemberPage] = useState(1)
  const MEMBERS_PAGE_SIZE = 5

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
  }, [selectedId, rows])

  useEffect(() => {
    setMemberPage(1)
  }, [selectedId])

  const selectedProfile = detail?.profile
  const leaders = (detail?.miembros ?? []).filter((member) => member.es_lider)
  const members = detail?.miembros ?? []
  const paginatedMembers = members.slice((memberPage - 1) * MEMBERS_PAGE_SIZE, memberPage * MEMBERS_PAGE_SIZE)
  const totalMemberPages = Math.max(1, Math.ceil(members.length / MEMBERS_PAGE_SIZE))
  const score = detail?.maturity.score ?? Number(selectedRowScore(rows, selectedId)) ?? 0
  const maxScore = detail?.maturity.maxScore ?? MAX_MATURITY

  function closeDetail() {
    setSelectedId(null)
    setMemberPage(1)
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
          <aside className="monitoring-detail">
            <div className="monitoring-detail-toolbar">
              <ActionButton label='Volver' icon={ChevronLeft} onClick={closeDetail}/>
              {onView ? <ActionButton label="Ver en la plataforma" icon={Globe} onClick={() => onView({ ...detail.profile })} /> : null}
              {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={() => onEdit({ ...detail.profile })} /> : null}
              {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={() => onDelete({ ...detail.profile })} /> : null}
            </div>

            {detail.profile.portada_dir ? (
              <img className="monitoring-portada" src={resolveApiPath(detail.profile.portada_dir)} alt={`Portada de ${detail.profile.nombre}`} />
            ) : null}

            <div className="monitoring-detail-header">
              {detail.profile.logo_dir ? (
                <img className="monitoring-logo" src={resolveApiPath(detail.profile.logo_dir)} alt={`Logo de ${detail.profile.nombre}`} />
              ) : (
                <div className="monitoring-logo-placeholder">{String(detail.profile.nombre ?? '').charAt(0).toUpperCase() || 'C'}</div>
              )}
              <div>
                <h3>{detail.profile.nombre}</h3>
                <p className="muted">{detail.profile.municipio} · {detail.profile.departamento}</p>
              </div>
            </div>

            {/* Detalles de la comunidad */}
            <div className="monitoring-section">
              <h4 className="section-title">Comunidad</h4>
              {detail.profile.descripcion ? <p className="monitoring-description">{detail.profile.descripcion}</p> : null}
              <div className="monitoring-contact">
                {detail.profile.numero_contacto ? (
                  <span className="contact-chip"><MapPin size={14} /> {String(detail.profile.numero_contacto)}</span>
                ) : null}
                {detail.profile.direccion ? (
                  <span className="contact-chip"><MapPin size={14} /> {String(detail.profile.direccion)}</span>
                ) : null}
                {detail.profile.fecha_registro ? <span className="contact-chip">Desde {String(detail.profile.fecha_registro)}</span> : null}
              </div>
            </div>

            {/* Líderes y asociaciones */}
            {(leaders.length > 0 || (detail.asociaciones ?? []).length > 0) ? (
              <div className="monitoring-section">
                <h4 className="section-title">Organización</h4>
                {leaders.length > 0 ? (
                  <div className="monitoring-members">
                    {leaders.map((leader) => (
                      <div key={String(leader.id)} className="leader-card">
                        <div className="leader-avatar">{String(leader.nombre ?? '').charAt(0).toUpperCase() || 'L'}</div>
                        <div className="leader-meta">
                          <p className="leader-name">{leader.nombre}</p>
                          <p className="muted">{leader.rol}{leader.contacto ? ` · ${leader.contacto}` : ''}</p>
                          {leader.correo ? <p className="muted">{leader.correo}</p> : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
                {(detail.asociaciones ?? []).length > 0 ? (
                  <div className="monitoring-sublist">
                    <h5 className="section-subtitle">Asociaciones</h5>
                    {detail.asociaciones!.map((asociacion) => (
                      <div key={String(asociacion.id)} className="preview-item">
                        <div className="preview-meta">
                          <div className="preview-title">{asociacion.nombre}</div>
                          <div className="preview-sub"><span>{asociacion.acronimo ?? 'Sin acrónimo'}</span></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Progreso de madurez */}
            <div className="monitoring-section">
              <h4 className="section-title">Madurez</h4>
              <div className="monitoring-progress">
                <div className="monitoring-progress-bar">
                  <span style={{ width: `${maxScore > 0 ? Math.min(100, (score / maxScore) * 100) : 0}%` }} />
                </div>
                <p className="monitoring-progress-meta">
                  <strong>{score}/{maxScore}</strong> criterios cumplidos · Nivel {detail.maturity.level.label}
                </p>
              </div>
              <ul className="indicator-list">
                {detail.maturity.indicators.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      className={`monitoring-criterion ${item.ok ? 'ok' : 'fail'}`}
                      onClick={() => {
                        if (item.ok || !onCriterion) return
                        const selectedRow = selectedId === null ? undefined : rows.find((candidate) => String(candidate.id_comunidad ?? '') === String(selectedId))
                        onCriterion(item.key, {
                          comunidadId: selectedProfile?.id_comunidad !== undefined && selectedProfile?.id_comunidad !== null ? String(selectedProfile.id_comunidad) : selectedId !== null ? String(selectedId) : undefined,
                          comunidadNombre: String(selectedProfile?.nombre ?? ''),
                          row: selectedRow,
                        })
                      }}
                    >
                      {item.ok ? <Check size={14} /> : <X size={14} />}
                      <span>{item.label}</span>
                      <span className="monitoring-criterion-status">{item.ok ? 'Cumple' : 'Faltante'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Redes sociales */}
            {detail.redes && detail.redes.length > 0 ? (
              <div className="monitoring-section">
                <h4 className="section-title">Redes sociales</h4>
                <div className="preview-list">
                  {detail.redes.map((red) => (
                    <div key={red.id} className="preview-item">
                      <div className="preview-meta">
                        <div className="preview-title">{red.red_social}</div>
                        <div className="preview-sub">{red.usuario ?? ''}</div>
                        {red.link ? <a href={red.link} target="_blank" rel="noopener noreferrer" className="preview-link">Ver enlace</a> : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Miembros */}
            <div className="monitoring-section">
              <h4 className="section-title">Miembros y liderazgo</h4>
              <div className="monitoring-members">
                <div className="member-stat">
                  <span className="stat-number">{detail.counts.miembros ?? 0}</span>
                  <span className="stat-label">miembros totales</span>
                </div>
              </div>
              <div className="members-list">
                <h5 className="section-subtitle">Miembros de la comunidad</h5>
                <div className="preview-list">
                  {paginatedMembers.map((m) => (
                    <div key={String(m.id)} className="preview-item member-item">
                      <div className="preview-meta">
                        <div className="preview-title">{m.nombre}</div>
                        <div className="preview-sub">
                          {m.es_lider ? <span className="role-chip leader-chip">Líder</span> : <span className="role-chip">{m.rol}</span>}
                          {m.contacto ? <span>{m.contacto}</span> : null}
                          {m.correo ? <span>{m.correo}</span> : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {members.length > MEMBERS_PAGE_SIZE ? (
                  <div className="monitoring-pagination">
                    <button type="button" className="btn btn-secondary" disabled={memberPage <= 1} onClick={() => setMemberPage((current) => Math.max(1, current - 1))}>
                      Anterior
                    </button>
                    <span>Página {memberPage} de {totalMemberPages}</span>
                    <button type="button" className="btn btn-secondary" disabled={memberPage >= totalMemberPages} onClick={() => setMemberPage((current) => current + 1)}>
                      Siguiente
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </aside>
        ) : null}
    </div>
  )
}

function selectedRowScore(rows: Record<string, unknown>[], selectedId: string | number | null): number {
  if (selectedId === null) return 0
  const row = rows.find((item) => String(item.id_comunidad ?? '') === String(selectedId))
  return Number(row?.maturity_score ?? 0)
}
