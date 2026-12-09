import { useMemo, useState } from 'react'
import {
  Check, X, ChevronLeft, ChevronRight, MapPin, Phone, Calendar, Compass, Globe, Pencil, Trash2,
  Network, Handshake, Search, Award, Clock, Building2, Mail, UserCheck, Download,
} from 'lucide-react'
import { resolveApiPath } from '../lib/api'
import { ActionButton } from './ActionButton'
import { formatDateLong } from '../lib/utils'

export type MaturityLevel = { label: string; color: string; maxScore?: number }

export type MonitoringDetailData = {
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
  asociaciones?: { id: number; nombre: string; acronimo?: string; logo_dir?: string | null }[]
  miembros?: {
    id: string | number
    id_miembro?: string | number
    nombre?: string
    nombres?: string
    cedula?: string
    contacto?: string
    correo?: string
    numero_contacto?: string
    email_contacto?: string
    rol?: string
    rol_nombre?: string
    estado?: string
    es_lider: boolean
  }[]
  gender?: { masculino: number; femenino: number; otros: number; sin_genero: number; total: number }
  counts?: { miembros: number; fotos: number; redes: number; posts: number; productos: number; rutas: number }
  maturity: {
    score: number
    maxScore: number
    level: MaturityLevel
    indicators: { key: string; label: string; ok: boolean; hint?: string }[]
  }
}

const MEMBERS_PAGE_SIZE = 5
const MAX_MATURITY = 10

function formatPhone(phone: unknown): string {
  if (!phone) return ''
  const clean = String(phone).replace(/\D/g, '')
  if (clean.length === 10) return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6)}`
  return String(phone)
}

function progressColorClass(score: number): string {
  if (score <= 3) return 'seg-crimson'
  if (score <= 7) return 'seg-amber'
  return 'seg-emerald'
}
function levelClass(score: number): string {
  if (score <= 3) return 'level-inicial'
  if (score <= 7) return 'level-medio'
  return 'level-alto'
}

export type MonitoringDetailProps = {
  detail: MonitoringDetailData
  onCriterion?: (key: string, context?: { comunidadId?: string; comunidadNombre?: string; row?: Record<string, unknown> }) => void
  onEdit?: (row: Record<string, unknown>) => void
  onDelete?: (row: Record<string, unknown>) => void
  onView?: (row: Record<string, unknown>) => void
  /** Abre la vista detalle del miembro (`Ver ficha`). */
  onViewMember?: (row: Record<string, unknown>) => void
  /** Click en asociación vinculada → vista detalle de asociación. */
  onAssociationClick?: (associationId: string | number, associationName: string) => void
  onClose?: () => void
  /** Fila original para pasar en el contexto del criterio. */
  row?: Record<string, unknown>
  /** Exportar la ficha. */
  onExport?: () => void
}

/** Panel de detalle de comunidad (propuesta "Ficha de Madurez Comunitaria"). */
export function MonitoringDetail({ detail, onCriterion, onEdit, onDelete, onView, onClose, onViewMember, onAssociationClick, row, onExport }: MonitoringDetailProps) {
  const profile = detail.profile
  const maturity = detail.maturity
  const score = Number(maturity.score ?? 0)
  const maxScore = Number(maturity.maxScore ?? MAX_MATURITY) || MAX_MATURITY
  const satisfied = Number.isFinite(score) ? score : 0
  const pct = Math.round((satisfied / maxScore) * 100)
  const remaining = Math.max(0, maxScore - satisfied)
  const level = maturity.level?.label ?? (satisfied <= 3 ? 'Nivel Inicial' : satisfied <= 7 ? 'Nivel Medio' : 'Nivel Alto')
  const indicators = maturity.indicators ?? []
  const visibilidad = profile.visibilidad === undefined || profile.visibilidad === null ? true : Number(profile.visibilidad) > 0 || profile.visibilidad === true

  const leaders = useMemo(() => (detail.miembros ?? []).filter((m) => m.es_lider), [detail.miembros])
  const members = detail.miembros ?? []
  const asociaciones = detail.asociaciones ?? []
  const rutasCount = detail.counts?.rutas ?? detail.rutas?.length ?? 0
  const phone = formatPhone(profile.numero_contacto)
  const communityId = String(profile.id_comunidad)

  // Filtros miembros
  const [memberQuery, setMemberQuery] = useState('')
  const [memberPage, setMemberPage] = useState(1)
  const filteredMembers = useMemo(() => {
    const q = memberQuery.toLowerCase().trim()
    if (!q) return members
    return members.filter((m) =>
      memberName(m).toLowerCase().includes(q) ||
      (m.contacto ?? '').replace(/\s/g, '').includes(q) ||
      (m.correo ?? '').toLowerCase().includes(q))
  }, [members, memberQuery])
  const totalMemberPages = Math.max(1, Math.ceil(filteredMembers.length / MEMBERS_PAGE_SIZE))
  const safeMemberPage = Math.min(memberPage, totalMemberPages)
  const paginatedMembers = filteredMembers.slice((safeMemberPage - 1) * MEMBERS_PAGE_SIZE, safeMemberPage * MEMBERS_PAGE_SIZE)
  const memberStart = filteredMembers.length ? (safeMemberPage - 1) * MEMBERS_PAGE_SIZE + 1 : 0
  const memberEnd = Math.min(safeMemberPage * MEMBERS_PAGE_SIZE, filteredMembers.length)

  // Filtros criterios de madurez
  const [criteriaFilter, setCriteriaFilter] = useState<'all' | 'missing' | 'done'>('all')
  const shownIndicators = useMemo(() => {
    if (criteriaFilter === 'missing') return indicators.filter((i) => !i.ok)
    if (criteriaFilter === 'done') return indicators.filter((i) => i.ok)
    return indicators
  }, [indicators, criteriaFilter])
  const missingCount = indicators.filter((i) => !i.ok).length

  function fireCriterion(key: string) {
    onCriterion?.(key, { comunidadId: communityId, comunidadNombre: profile.nombre, row })
  }

  return (
    <div className="monitoring-detail-layout">

      <div className="monitoring-detail-cols">
        {/* Columna izquierda */}
        <div className="monitoring-detail-main">
          {/* Hero comunidad */}
          <section className="panel-card monitoring-community-hero">
            {profile.portada_dir ? <img className="monitoring-portada" src={resolveApiPath(profile.portada_dir)} alt={`Portada de ${profile.nombre}`} /> : null}
            <div className="monitoring-community-hero-top">
              <div className="monitoring-community-hero-id">
                {onClose ? <ActionButton icon={ChevronLeft} onClick={onClose} label='Volver al listado' /> : null}
                <span className="monitoring-community-logo">
                  {profile.logo_dir ? <img src={resolveApiPath(profile.logo_dir)} alt={profile.nombre} /> : <span>{profile.nombre.charAt(0).toUpperCase() || 'C'}</span>}
                </span>
                <div className="min-w-0">
                  <div className="monitoring-community-name-row">
                    <h3 className="monitoring-community-name">{profile.nombre}</h3>
                    <span className={`member-badge ${visibilidad ? 'badge-ok' : 'badge-muted'}`}><span className="dot" /> {visibilidad ? 'Visible' : 'No visible'}</span>
                  </div>
                  <p className="monitoring-community-loc"><MapPin size={13} /> {[profile.municipio, profile.departamento].filter(Boolean).join(' · ')}</p>
                </div>
              </div>

              <div className="monitoring-community-actions">
                {onView ? <ActionButton label="Ver en la plataforma" icon={Globe} onClick={() => onView({ ...profile })} /> : null}
                {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={() => onEdit({ ...profile })} /> : null}
                {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={() => onDelete({ ...profile })} /> : null}
              </div>
            </div>

            <div className="monitoring-community-body">
              <div>
                <span className="monitoring-block-eyebrow">Descripción comunitaria</span>
                {profile.descripcion ? <p className="monitoring-description">{profile.descripcion}</p> : <p className="muted">Sin descripción.</p>}
              </div>
              <div className="monitoring-contact">
                {phone ? <span className="contact-chip"><Phone size={13} /> {phone}</span> : null}
                {profile.fecha_registro ? <span className="contact-chip"><Calendar size={13} /> Registrada el <strong>{formatDateLong(profile.fecha_registro)}</strong></span> : null}
                <span className="contact-chip"><Compass size={13} /> {rutasCount} {rutasCount === 1 ? 'ruta turística activa' : 'rutas turísticas activas'}</span>
              </div>
            </div>
          </section>

          {/* Organización y Gobernanza */}
          <section className="panel-card monitoring-org">
            <div className="monitoring-section-head">
              <span className="monitoring-block-eyebrow"><Network size={13} /> Organización y Gobernanza</span>
              <span className="muted">{leaders.length} {leaders.length === 1 ? 'líder' : 'líderes'} · {asociaciones.length} {asociaciones.length === 1 ? 'asociación' : 'asociaciones'}</span>
            </div>
            <div className="monitoring-org-grid">
              {leaders.length ? leaders.map((leader) => (
                <div key={String(leader.id)} className="monitoring-org-card">
                  <span className="monitoring-org-avatar"><UserCheck size={14} /></span>
                  <div className="min-w-0">
                    <span className="monitoring-org-tag tag-leader">Líder definido</span>
                    <h4 className="monitoring-org-name">{memberName(leader)}</h4>
                    {(leader.contacto ?? leader.numero_contacto) ? <p className="monitoring-org-meta"><Phone size={11} /> {formatPhone(leader.contacto ?? leader.numero_contacto)}</p> : null}
                    {(leader.correo ?? leader.email_contacto) ? <p className="monitoring-org-meta"><Mail size={11} /> <span className="truncate">{leader.correo ?? leader.email_contacto}</span></p> : null}
                  </div>
                </div>
              )) : (
                <div className="monitoring-org-card muted"><span className="monitoring-org-avatar"><Building2 size={14} /></span><div><h4 className="monitoring-org-name">Sin líder definido</h4></div></div>
              )}

              {asociaciones.length ? asociaciones.map((asociacion) => (
                <div key={String(asociacion.id)} className="monitoring-org-card">
                  <span className="monitoring-org-avatar amber">{asociacion.logo_dir ? <img src={resolveApiPath(asociacion.logo_dir)} alt={asociacion.nombre} /> : <Handshake size={14} />}</span>
                  <div className="min-w-0">
                    <button type="button" className="monitoring-org-tag tag-assoc monitoring-assoc-link" onClick={(e) => { e.stopPropagation(); onAssociationClick?.(asociacion.id, asociacion.nombre) }}>Asociación vinculada</button>
                    <h4 className="monitoring-org-name">{asociacion.nombre}</h4>
                    {asociacion.acronimo ? <p className="monitoring-org-meta">Sigla: {asociacion.acronimo}</p> : null}
                  </div>
                </div>
              )) : (
                <div className="monitoring-org-card muted"><span className="monitoring-org-avatar amber"><Handshake size={14} /></span><div><h4 className="monitoring-org-name">Sin asociación vinculada</h4></div></div>
              )}
            </div>
          </section>

          {/* Miembros y liderazgo */}
          <section className="panel-card monitoring-members-section">
            <div className="monitoring-section-head">
              <div className="monitoring-members-head">
                <span className="monitoring-members-count"><strong>{members.length}</strong><span>Miembros</span></span>
                <div>
                  <span className="monitoring-block-eyebrow">Miembros y Liderazgo</span>
                  <p className="muted">Integrantes activos censados en {profile.nombre}</p>
                </div>
              </div>
              <div className="monitoring-member-search">
                <Search size={13} />
                <input type="text" value={memberQuery} onChange={(e) => { setMemberQuery(e.target.value); setMemberPage(1) }} placeholder="Buscar miembro..." />
              </div>
            </div>

            <div className="monitoring-members-list">
              {paginatedMembers.length ? paginatedMembers.map((m) => (
                <div key={String(m.id)} className="monitoring-member-row">
                  <div className="monitoring-member-left">
                    <span className={`monitoring-member-avatar ${m.es_lider ? 'is-leader' : ''}`}>{initials(memberName(m))}</span>
                    <div className="min-w-0">
                      <div className="monitoring-member-name-row">
                        <span className="monitoring-member-name">{memberName(m)}</span>
                        <span className={`monitoring-org-tag ${m.es_lider ? 'tag-leader' : ''}`}>{m.es_lider ? 'Líder' : (m.rol ?? 'miembro')}</span>
                      </div>
                      <div className="monitoring-member-meta">{m.contacto ? <span>{formatPhone(m.contacto)}</span> : null}{m.correo ? <span>• {m.correo}</span> : null}</div>
                    </div>
                  </div>
                  {onViewMember ? <button type="button" className="monitoring-member-link" onClick={() => onViewMember({ id_miembro: m.id_miembro ?? m.id, nombres: memberName(m), comunidad: profile.nombre, id_comunidad: communityId, rol: m.rol ?? m.rol_nombre, contacto: m.contacto ?? m.numero_contacto, correo: m.correo ?? m.email_contacto, numero_contacto: m.numero_contacto ?? m.contacto, cedula: m.cedula, es_lider: m.es_lider })}>Ver ficha →</button> : null}
                </div>
              )) : <div className="empty-state">No se encontraron miembros con ese criterio.</div>}
            </div>

            <div className="monitoring-pagination">
              <span className="muted">{filteredMembers.length === 0 ? '0 resultados' : `Mostrando ${memberStart}–${memberEnd} de ${filteredMembers.length} miembros`}</span>
              <div className="monitoring-pagination-controls">
                <button type="button" className="btn btn-secondary btn-sm" disabled={safeMemberPage <= 1} onClick={() => setMemberPage((c) => Math.max(1, c - 1))}>Anterior</button>
                <span className="monitoring-page-indicator">{safeMemberPage} / {totalMemberPages}</span>
                <button type="button" className="btn btn-secondary btn-sm" disabled={safeMemberPage >= totalMemberPages} onClick={() => setMemberPage((c) => Math.min(totalMemberPages, c + 1))}>Siguiente</button>
              </div>
            </div>
          </section>
        </div>

        {/* Columna derecha: Diagnóstico de Madurez */}
        <aside className="monitoring-detail-aside">
          <section className="panel-card monitoring-maturity">
            <div className="monitoring-maturity-head">
              <span className="monitoring-block-eyebrow"><Award size={13} /> Diagnóstico de Madurez</span>
              <span className={`monitoring-level-badge ${levelClass(satisfied)}`}>{level}</span>
            </div>

            <div className="monitoring-maturity-score">
              <div><strong>{satisfied}</strong><span>/ {maxScore} criterios cumplidos</span></div>
              <span className="monitoring-maturity-pct">{pct}%</span>
            </div>

            <div className="monitoring-segments" role="progressbar" aria-valuenow={satisfied} aria-valuemax={maxScore}>
              {Array.from({ length: maxScore }).map((_, i) => <span key={i} className={`seg ${i < satisfied ? progressColorClass(satisfied) : 'seg-idle'}`} />)}
            </div>

            <div className="monitoring-criteria-toolbar">
              <div className="filter-tabs">
                <button type="button" className={criteriaFilter === 'all' ? 'filter-tab active' : 'filter-tab'} onClick={() => setCriteriaFilter('all')}>Todos ({maxScore})</button>
                <button type="button" className={criteriaFilter === 'missing' ? 'filter-tab active' : 'filter-tab'} onClick={() => setCriteriaFilter('missing')}>Faltantes ({missingCount})</button>
                <button type="button" className={criteriaFilter === 'done' ? 'filter-tab active' : 'filter-tab'} onClick={() => setCriteriaFilter('done')}>Cumplen ({satisfied})</button>
              </div>
              <span className="muted"><Clock size={11} /> Clic para validar</span>
            </div>

            <ul className="monitoring-criteria-list">
              {shownIndicators.map((item) => {
                const actionable = Boolean(onCriterion) && !item.ok
                return (
                  <li key={item.key}>
                    <button type="button" className={`monitoring-criterion ${item.ok ? 'ok' : 'fail'}`} onClick={() => { if (actionable) fireCriterion(item.key) }} disabled={!actionable}>
                      <span className={`criterion-check ${item.ok ? 'is-ok' : 'is-fail'}`}>{item.ok ? <Check size={12} /> : <X size={12} />}</span>
                      <span className="criterion-text"><span className="criterion-label">{item.label}</span>{item.hint ? <span className="criterion-hint">{item.hint}</span> : null}</span>
                      <span className="monitoring-criterion-status">{item.ok ? 'Cumple' : 'Faltante'}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="monitoring-maturity-footer">
              <p className="muted">
                {satisfied >= 8
                  ? <><strong>✓ Comunidad lista</strong> para visibilidad destacada en el directorio.</>
                  : <>Completa <strong>{Math.max(0, 8 - satisfied)} {(8 - satisfied) === 1 ? 'criterio más' : 'criterios más'}</strong> para alcanzar el Nivel Alto (80%).</>}
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={onExport ?? (() => window.print())}><Download size={13} /> Exportar ficha</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join('').toUpperCase() || '?'
}

function memberName(m: { nombre?: string; nombres?: string }): string {
  return String(m.nombre ?? m.nombres ?? '')
}
