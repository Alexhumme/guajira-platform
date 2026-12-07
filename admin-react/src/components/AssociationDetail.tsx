import { useEffect, useState } from 'react'
import {
  Handshake, Building2, Users, Share2, Globe, Phone, Mail, User, Calendar, ChevronLeft,
  Check, CheckCircle2, Copy, Sparkles, PhoneCall, UserCheck, ExternalLink, Hash, Eye, EyeOff, Pencil, Trash2,
} from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'
import type { ColumnDefinition } from '../types'
import { FilterableList } from './FilterableList'
import { formatValue, formatDateLong } from '../lib/utils'

export type Association = Record<string, unknown> & { id_asociacion: string | number }

type Representante = { id_miembro_representante: string; id_asociacion: string; id_miembro: string; miembro?: string; comunidad?: string; nombres?: string }
type Red = { id_red_asociacion: string; id_asociacion: string; red_social: string; usuario?: string; link?: string }
type ComunidadVinculada = { id_asociacion_comunidad: string; id_asociacion: string; id_comunidad: string | number; comunidad?: string; nombre?: string }

const REP_COLUMNS: ColumnDefinition[] = [{ key: 'miembro', label: 'Representante' }, { key: 'comunidad', label: 'Comunidad' }]
const RED_COLUMNS: ColumnDefinition[] = [{ key: 'red_social', label: 'Red social' }, { key: 'usuario', label: 'Usuario' }]
const COM_COLUMNS: ColumnDefinition[] = [{ key: 'comunidad', label: 'Comunidad' }, { key: 'nombre', label: 'Comunidad' }]

type AssociationDetailProps = {
  association: Association
  onClose?: () => void
  onBack?: () => void
  onEdit?: (association: Association) => void
  onDelete?: (association: Association) => void
  onCommunityClick?: (communityId: string | number, communityName: string) => void
  onMemberClick?: (memberId: string | number, memberName: string) => void
  /** Publicar / ocultar. */
  onToggleVisibility?: (association: Association, visible: boolean) => void
}

function copy(text: string) { if (text) void navigator.clipboard?.writeText(text) }
function initials(text: string): string { return text.split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join('').toUpperCase() || 'A' }

/** Vista detalle de asociación (propuesta "Ficha de Asociación"). */
export function AssociationDetail({ association, onClose, onBack, onEdit, onDelete, onCommunityClick, onMemberClick, onToggleVisibility }: AssociationDetailProps) {
  const id = String(association.id_asociacion)
  const [full, setFull] = useState<Association>(association)
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [redes, setRedes] = useState<Red[]>([])
  const [comunidades, setComunidades] = useState<ComunidadVinculada[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'datos' | 'representantes' | 'redes' | 'comunidades'>('datos')

  useEffect(() => {
    let mounted = true
    setLoading(true)
    async function load() {
      try {
        const [list, reps, redesData, coms] = await Promise.all([
          readJson<Association[]>('/api/asociaciones').catch(() => [] as Association[]),
          readJson<Representante[]>(`/api/asociaciones/${id}/representantes`).catch(() => [] as Representante[]),
          readJson<Red[]>(`/api/asociaciones/${id}/redes`).catch(() => [] as Red[]),
          readJson<ComunidadVinculada[]>(`/api/asociaciones/${id}/comunidades`).catch(() => [] as ComunidadVinculada[]),
        ])
        if (!mounted) return
        const found = Array.isArray(list) ? list.find((a) => String(a.id_asociacion) === id) : undefined
        setFull((c) => ({ ...c, ...(found ?? {}) }))
        setRepresentantes(Array.isArray(reps) ? reps : [])
        setRedes(Array.isArray(redesData) ? redesData : [])
        setComunidades(Array.isArray(coms) ? coms : [])
      } catch { if (mounted) { setRepresentantes([]); setRedes([]); setComunidades([]) } } finally { if (mounted) setLoading(false) }
    }
    void load()
    return () => { mounted = false }
  }, [id])

  const name = String(full.nombre ?? 'Asociación')
  const acronimo = String(full.acronimo ?? '')
  const logo = String(full.logo_dir ?? '')
  const visibilidad = full.visibilidad === undefined || full.visibilidad === null ? true : Number(full.visibilidad) > 0
  const phone = String(full.telefono ?? '')
  const email = String(full.correo ?? '')
  const descripcion = String(full.descripcion ?? '')

  const senaName = String(full.nombre_representante_sena ?? '')
  const senaPhone = String(full.telefono_representante_sena ?? '')
  const senaEmail = String(full.correo_representante_sena ?? '')
  const hasSena = Boolean(senaName || senaPhone || senaEmail)

  const comunidadesRows = comunidades.map((c) => ({ ...c, comunidad: c.comunidad ?? c.nombre ?? '', nombre: c.nombre ?? c.comunidad ?? '' }))
  const repRows = representantes.map((r) => ({ ...r, miembro: r.miembro ?? r.nombres ?? '' }))

  return (
    <div className="association-detail panel-card">
      {/* Header contextual */}
      <header className="association-context">
        <div>
          <nav className="association-breadcrumb">
            <span className="assoc-bc-root">Gestión</span>
            <span className="assoc-bc-sep">/</span>
            <button type="button" className="assoc-bc-link" onClick={onBack ?? onClose}>Asociaciones</button>
            <span className="assoc-bc-sep">/</span>
            <span className="assoc-bc-current">{acronimo || name}</span>
          </nav>
          <div className="association-title-row">
            <h1>Ficha de Asociación</h1>
            <span className="assoc-live"><span className="dot" /> Datos en vivo</span>
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBack ?? onClose}><ChevronLeft size={14} /> Volver al listado</button>
      </header>

      {/* Card */}
      <section className="association-card">
        {/* Hero */}
        <div className="association-hero">
          <div className="association-hero-main">
            <span className="association-logo">{logo ? <img src={resolveApiPath(logo)} alt={name} /> : initials(acronimo || name)}</span>
            <div className="association-identity">
              <div className="association-name-row">
                <h2>{name}</h2>
                <span className={`member-badge ${visibilidad ? 'badge-ok' : 'badge-muted'}`}><span className="dot" /> {visibilidad ? 'Visible' : 'No visible'}</span>
              </div>
              <div className="association-sub">
                {acronimo ? <span className="assoc-acronimo">Acrónimo: {acronimo}</span> : null}
                {full.fecha_registro ? <span><Calendar size={12} /> Registrada el <strong>{formatDateLong(full.fecha_registro)}</strong></span> : null}
                <span><Building2 size={12} /> <strong>{comunidades.length}</strong> comunidades vinculadas</span>
              </div>
            </div>
          </div>
          <div className="association-actions">
            {onToggleVisibility ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => onToggleVisibility(full, !visibilidad)}>{visibilidad ? <EyeOff size={13} /> : <Eye size={13} />} {visibilidad ? 'Ocultar' : 'Publicar'}</button> : null}
            {onEdit ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(full)}><Pencil size={13} /> Editar</button> : null}
            {onDelete ? <button type="button" className="btn btn-destructive btn-sm" title="Eliminar asociación" onClick={() => onDelete(full)}><Trash2 size={14} /></button> : null}
          </div>
        </div>

        {/* Tabs */}
        <nav className="association-tabs" role="tablist">
          <TabBtn id="datos" icon={Handshake} label="Datos generales" active={activeTab} onSelect={setActiveTab} />
          <TabBtn id="representantes" icon={Users} label="Representantes" count={representantes.length} active={activeTab} onSelect={setActiveTab} />
          <TabBtn id="redes" icon={Share2} label="Redes sociales" count={redes.length} active={activeTab} onSelect={setActiveTab} />
          <TabBtn id="comunidades" icon={Building2} label="Comunidades vinculadas" count={comunidades.length} active={activeTab} onSelect={setActiveTab} />
        </nav>

        <div className="association-body" role="tabpanel">
          {activeTab === 'datos' ? renderDatos() : null}
          {activeTab === 'representantes' ? renderRepresentantes() : null}
          {activeTab === 'redes' ? renderRedes() : null}
          {activeTab === 'comunidades' ? renderComunidades() : null}
        </div>
      </section>

      {loading ? <div className="empty-state">Cargando…</div> : null}
    </div>
  )

  function renderDatos() {
    return (
      <div className="association-datos-grid">
        <div className="association-main">
          <div className="assoc-block">
            <div className="assoc-block-head"><h3 className="assoc-block-title"><Sparkles size={14} /> Reseña e Identidad Cultural</h3></div>
            {descripcion ? <p className="assoc-desc">{descripcion}</p> : <p className="muted">Sin descripción.</p>}
          </div>

          <div className="assoc-block">
            <h3 className="assoc-block-title"><PhoneCall size={14} /> Contacto Directo de la Asociación</h3>
            <div className="assoc-field-grid">
              <div className="assoc-field">
                <span className="assoc-field-label">Teléfono / WhatsApp</span>
                <span className="assoc-field-value">{phone || '—'}</span>
                {phone ? <button type="button" className="assoc-copy" title="Copiar teléfono" onClick={() => copy(phone)}><Copy size={12} /></button> : null}
              </div>
              <div className="assoc-field">
                <span className="assoc-field-label">Correo institucional</span>
                <span className="assoc-field-value truncate">{email || '—'}</span>
                {email ? <button type="button" className="assoc-copy" title="Copiar correo" onClick={() => copy(email)}><Copy size={12} /></button> : null}
              </div>
            </div>
          </div>
        </div>

        <div className="association-aside">
          {/* Representante SENA */}
          <div className="assoc-block assoc-sena">
            <div className="assoc-block-head"><h3 className="assoc-block-title"><UserCheck size={14} /> Representante SENA</h3><span className="assoc-tag ok">Acompañamiento</span></div>
            {hasSena ? (
              <div className="assoc-sena-card">
                <div className="assoc-sena-id"><span className="assoc-avatar">{initials(senaName)}</span><div><h4>{senaName}</h4><p>Enlace Institucional SENA</p></div></div>
                <div className="assoc-sena-contact">
                  {senaPhone ? <div><span><Phone size={12} /> {senaPhone}</span><button type="button" onClick={() => copy(senaPhone)}>Copiar</button></div> : null}
                  {senaEmail ? <div><span className="truncate"><Mail size={12} /> {senaEmail}</span><button type="button" onClick={() => copy(senaEmail)}>Copiar</button></div> : null}
                </div>
              </div>
            ) : <p className="muted">Sin representante SENA registrado.</p>}
          </div>

          {/* Articulación territorial */}
          <div className="assoc-block">
            <p className="assoc-block-label">Articulación territorial</p>
            <div className="assoc-articulacion">
              <button type="button" onClick={() => setActiveTab('comunidades')}><strong>{comunidades.length}</strong><span>Comunidades</span></button>
              <button type="button" onClick={() => setActiveTab('representantes')}><strong>{representantes.length}</strong><span>Vocero</span></button>
              <button type="button" onClick={() => setActiveTab('redes')}><strong>{redes.length}</strong><span>Red social</span></button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  function renderRepresentantes() {
    return (
      <div className="assoc-tab-section">
        <FilterableList
          rows={repRows}
          columns={REP_COLUMNS}
          sectionKey="representantes"
          title="Representantes"
          subtitle={`Personas autorizadas como representantes de ${acronimo || name}.`}
          emptyMessage="Esta asociación no tiene representantes."
          renderItem={(rep, i) => (
            <button key={String(rep.id_miembro_representante ?? i)} type="button" className="assoc-person-card" onClick={() => onMemberClick?.(String(rep.id_miembro), String(rep.miembro ?? ''))}>
              <span className="assoc-avatar">{initials(String(rep.miembro ?? ''))}</span>
              <span className="assoc-person-info"><span className="assoc-person-name">{formatValue(rep.miembro)}</span><span className="assoc-person-meta">Comunidad: {formatValue(rep.comunidad)}</span></span>
            </button>
          )}
        />
      </div>
    )
  }

  function renderRedes() {
    return (
      <div className="assoc-tab-section">
        <FilterableList
          rows={redes}
          columns={RED_COLUMNS}
          sectionKey="redes"
          title="Redes sociales"
          subtitle="Canales digitales verificados de la asociación."
          emptyMessage="Esta asociación no tiene redes sociales."
          renderItem={(red, i) => (
            <div key={String(red.id_red_asociacion ?? i)} className="assoc-red-card">
              <span className="assoc-red-icon"><Share2 size={18} /></span>
              <div className="assoc-red-info"><p className="assoc-red-title">{formatValue(red.red_social)}</p><p className="assoc-red-sub">{red.usuario ? String(red.usuario) : ''}</p></div>
              {red.link ? <a href={String(red.link)} target="_blank" rel="noopener noreferrer" className="assoc-red-link" title="Abrir enlace"><ExternalLink size={16} /></a> : null}
            </div>
          )}
        />
      </div>
    )
  }

  function renderComunidades() {
    return (
      <div className="assoc-tab-section">
        <FilterableList
          rows={comunidadesRows}
          columns={COM_COLUMNS}
          sectionKey="comunidades"
          title="Comunidades vinculadas"
          subtitle={`Comunidades articuladas bajo ${name}.`}
          emptyMessage="Esta asociación no tiene comunidades vinculadas."
          renderItem={(com, i) => (
            <button key={String(com.id_asociacion_comunidad ?? com.id_comunidad ?? i)} type="button" className="assoc-comunidad-card" onClick={() => onCommunityClick?.(com.id_comunidad as string | number, String(com.comunidad ?? com.nombre ?? ''))}>
              <div><h4 className="assoc-comunidad-name">{formatValue(com.comunidad ?? com.nombre)}</h4><p className="muted">{String(com.municipio ?? '')}</p></div>
              <span className="assoc-comunidad-link">Ver comunidad →</span>
            </button>
          )}
        />
      </div>
    )
  }
}

function TabBtn({ id, icon: Icon, label, count, active, onSelect }: { id: string; icon: typeof Globe; label: string; count?: number; active: string; onSelect: (id: any) => void }) {
  return (
    <button type="button" role="tab" aria-selected={active === id} className={`association-tab ${active === id ? 'active' : ''}`} onClick={() => onSelect(id)}>
      <Icon size={15} /><span>{label}</span>{typeof count === 'number' ? <span className="association-tab-count">{count}</span> : null}
    </button>
  )
}
