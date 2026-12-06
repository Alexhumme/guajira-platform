import { useEffect, useState } from 'react'
import { Handshake, Building2, Users, Share2, Globe, Phone, Mail, User, Calendar, ChevronLeft } from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'
import type { ColumnDefinition } from '../types'
import { EntityDetail } from './EntityDetail'
import { FilterableList } from './FilterableList'
import { formatValue, formatDateLong } from '../lib/utils'

export type Association = Record<string, unknown> & { id_asociacion: string | number }

type Representante = {
  id_miembro_representante: string
  id_asociacion: string
  id_miembro: string
  miembro?: string
  comunidad?: string
  nombres?: string
}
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
  /** Click en comunidad vinculada → detalle de comunidad. */
  onCommunityClick?: (communityId: string | number, communityName: string) => void
  /** Click en representante → detalle de miembro. */
  onMemberClick?: (memberId: string | number, memberName: string) => void
}

/** Vista detalle de asociación: datos + representantes + redes + comunidades vinculadas. */
export function AssociationDetail({ association, onClose, onBack, onEdit, onDelete, onCommunityClick, onMemberClick }: AssociationDetailProps) {
  const id = String(association.id_asociacion)
  const [full, setFull] = useState<Association>(association)
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [redes, setRedes] = useState<Red[]>([])
  const [comunidades, setComunidades] = useState<ComunidadVinculada[]>([])
  const [loading, setLoading] = useState(true)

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
        setFull((current) => ({ ...current, ...(found ?? {}) }))
        setRepresentantes(Array.isArray(reps) ? reps : [])
        setRedes(Array.isArray(redesData) ? redesData : [])
        setComunidades(Array.isArray(coms) ? coms : [])
      } catch {
        if (mounted) { setRepresentantes([]); setRedes([]); setComunidades([]) }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void load()
    return () => { mounted = false }
  }, [id])

  const [activeTab, setActiveTab] = useState<string>('datos')
  const name = String(full.nombre ?? 'Asociación')
  const acronimo = String(full.acronimo ?? '')
  const logo = String(full.logo_dir ?? '')
  const initials = (acronimo || name).slice(0, 2).toUpperCase()
  const visibilidad = full.visibilidad === undefined || full.visibilidad === null ? true : Number(full.visibilidad) > 0

  const comunidadesRows = comunidades.map((c) => ({ ...c, comunidad: c.comunidad ?? c.nombre ?? '', nombre: c.nombre ?? c.comunidad ?? '' }))
  const repRows = representantes.map((r) => ({ ...r, miembro: r.miembro ?? r.nombres ?? '' }))

  return (
    <EntityDetail
      title={name}
      subtitle={acronimo || (full.telefono ? String(full.telefono) : undefined)}
      onClose={onClose}
      onBack={onBack}
      onEdit={onEdit ? () => onEdit(full) : undefined}
      onDelete={onDelete ? () => onDelete(full) : undefined}
      leading={(
        <span className="entity-detail-avatar">
          {logo ? <img src={resolveApiPath(logo)} alt={name} /> : <span>{initials}</span>}
        </span>
      )}
      tabs={[
        {
          id: 'datos', label: 'Datos', icon: Handshake, render: () => (
            <div className="member-datos-grid">
              <div className="member-datos-main">
                <div className="member-block">
                  <h3 className="member-block-title"><Handshake size={15} /> Datos de la asociación</h3>
                  <div className="member-field-grid">
                    <Field label="Nombre" value={full.nombre} />
                    <Field label="Acrónimo" value={full.acronimo} />
                    <Field label="Estado" value={visibilidad ? 'Visible' : 'No visible'} />
                    <Field label="Registrada" value={full.fecha_registro ? formatDateLong(full.fecha_registro) : ''} icon={Calendar} />
                  </div>
                  {full.descripcion ? <p className="monitoring-description">{String(full.descripcion)}</p> : null}
                </div>
                <div className="member-block">
                  <h3 className="member-block-title"><Phone size={15} /> Contacto</h3>
                  <div className="member-field-grid">
                    <Field label="Teléfono" value={full.telefono} icon={Phone} />
                    <Field label="Correo" value={full.correo} icon={Mail} />
                  </div>
                </div>
                {(full.nombre_representante_sena || full.telefono_representante_sena || full.correo_representante_sena) ? (
                  <div className="member-block">
                    <h3 className="member-block-title"><User size={15} /> Representante SENA</h3>
                    <div className="member-field-grid">
                      <Field label="Nombre" value={full.nombre_representante_sena} />
                      <Field label="Teléfono" value={full.telefono_representante_sena} icon={Phone} />
                      <Field label="Correo" value={full.correo_representante_sena} icon={Mail} />
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ),
        },
        {
          id: 'representantes', label: 'Representantes', icon: Users, count: representantes.length, render: () => (
            <FilterableList
              rows={repRows}
              columns={REP_COLUMNS}
              sectionKey="representantes"
              title="Representantes"
              emptyMessage="Esta asociación no tiene representantes."
              renderItem={(rep, i) => (
                <button key={String(rep.id_miembro_representante ?? i)} type="button" className="preview-item member-item" onClick={() => onMemberClick?.(String(rep.id_miembro), String(rep.miembro ?? ''))}>
                  <div className="preview-meta"><div className="preview-title">{formatValue(rep.miembro)}</div><div className="preview-sub">{rep.comunidad ? String(rep.comunidad) : ''}</div></div>
                </button>
              )}
            />
          ),
        },
        {
          id: 'redes', label: 'Redes sociales', icon: Share2, count: redes.length, render: () => (
            <FilterableList
              rows={redes}
              columns={RED_COLUMNS}
              sectionKey="redes"
              title="Redes sociales"
              emptyMessage="Esta asociación no tiene redes sociales."
              renderItem={(red, i) => (
                <div key={String(red.id_red_asociacion ?? i)} className="preview-item member-item">
                  <div className="preview-meta">
                    <div className="preview-title">{formatValue(red.red_social)}</div>
                    <div className="preview-sub">{red.usuario ? String(red.usuario) : ''}{red.link ? <a href={String(red.link)} target="_blank" rel="noopener noreferrer" className="preview-link" onClick={(e) => e.stopPropagation()}>Ver enlace</a> : null}</div>
                  </div>
                </div>
              )}
            />
          ),
        },
        {
          id: 'comunidades', label: 'Comunidades vinculadas', icon: Building2, count: comunidades.length, render: () => (
            <FilterableList
              rows={comunidadesRows}
              columns={COM_COLUMNS}
              sectionKey="comunidades"
              title="Comunidades vinculadas"
              emptyMessage="Esta asociación no tiene comunidades vinculadas."
              renderItem={(com, i) => (
                <button key={String(com.id_asociacion_comunidad ?? com.id_comunidad ?? i)} type="button" className="preview-item member-item" onClick={() => onCommunityClick?.(com.id_comunidad as string | number, String(com.comunidad ?? com.nombre ?? ''))}>
                  <div className="preview-meta"><div className="preview-title">{formatValue(com.comunidad ?? com.nombre)}</div></div>
                </button>
              )}
            />
          ),
        },
      ]}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? <div className="empty-state">Cargando…</div> : null}
    </EntityDetail>
  )
}

function Field({ label, value, icon: Icon }: { label: string; value: unknown; icon?: typeof Globe }) {
  return <div className="member-field"><span className="member-field-label">{Icon ? <Icon size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} /> : null}{label}</span><span className="member-field-value">{formatValue(value)}</span></div>
}
