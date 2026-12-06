import { useEffect, useState } from 'react'
import { User, Mail, Phone, ShieldCheck, Calendar, Clock, Building2 } from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'
import { EntityDetail } from './EntityDetail'
import { formatDateLong, formatValue } from '../lib/utils'

export type AdminUser = {
  id_admin?: number | string
  username?: string
  active?: boolean | number
  correo?: string | null
  nombres?: string | null
  apellidos?: string | null
  telefono?: string | null
  created_at?: string
  updated_at?: string
  avatar_dir?: string | null
}

type AdminProfileProps = {
  /** Admin seleccionado (id + datos parciales). */
  admin: AdminUser
  onBack: () => void
  onClose?: () => void
  onEdit?: (admin: AdminUser) => void
  onDelete?: (admin: AdminUser) => void
}

/** Vista detalle de administrador. */
export function AdminProfile({ admin, onBack, onClose, onEdit, onDelete }: AdminProfileProps) {
  const id = admin.id_admin
  const [full, setFull] = useState<AdminUser>(admin)
  const [loading, setLoading] = useState(false)

  // Cargar datos completos desde /api/admins.
  useEffect(() => {
    let mounted = true
    if (id === undefined || id === null || id === '') { setFull(admin); return }
    setLoading(true)
    readJson<AdminUser[]>('/api/admins')
      .then((list) => {
        if (!mounted) return
        const found = Array.isArray(list) ? list.find((a) => String(a.id_admin) === String(id)) : undefined
        setFull((current) => ({ ...current, ...(found ?? {}) }))
      })
      .catch(() => { if (mounted) setFull(admin) })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const name = [full.nombres, full.apellidos].filter(Boolean).join(' ').trim() || full.username || 'Administrador'
  const isActive = full.active === undefined ? true : Boolean(full.active === true || full.active === 1 || String(full.active) === '1')
  const avatar = String(full.avatar_dir ?? '')
  const initials = name.split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join('').toUpperCase() || 'A'

  return (
    <EntityDetail
      title={name}
      subtitle={full.username ? `@${full.username}` : 'Administrador'}
      onBack={onBack}
      onClose={onClose}
      onEdit={onEdit ? () => onEdit(full) : undefined}
      onDelete={onDelete ? () => onDelete(full) : undefined}
      leading={(
        <span className="entity-detail-avatar">
          {avatar ? <img src={resolveApiPath(avatar)} alt={name} /> : <span>{initials}</span>}
        </span>
      )}
    >
      <div className="member-datos-grid">
        <div className="member-datos-main">
          <div className="member-block">
            <h3 className="member-block-title"><User size={15} /> Datos personales</h3>
            <div className="member-field-grid">
              <Field label="Nombres" value={full.nombres} />
              <Field label="Apellidos" value={full.apellidos} />
              <Field label="Usuario" value={full.username} />
            </div>
          </div>

          <div className="member-block">
            <h3 className="member-block-title"><Mail size={15} /> Contacto</h3>
            <div className="member-field-grid">
              <Field label="Correo electrónico" value={full.correo} />
              <Field label="Teléfono" value={full.telefono} />
            </div>
          </div>
        </div>

        <div className="member-datos-aside">
          <div className="member-block">
            <h3 className="member-block-title"><ShieldCheck size={15} /> Cuenta</h3>
            <div className="member-field-grid">
              <Field label="ID" value={full.id_admin} icon={Building2} />
              <Field label="Estado" value={isActive ? 'Activo' : 'Inactivo'} />
              <Field label="Creada" value={full.created_at ? formatDateLong(full.created_at) : ''} icon={Calendar} />
              <Field label="Actualizada" value={full.updated_at ? formatDateLong(full.updated_at) : ''} icon={Clock} />
            </div>
          </div>
        </div>
      </div>
      {loading ? <div className="empty-state">Cargando perfil…</div> : null}
    </EntityDetail>
  )
}

function Field({ label, value, icon: Icon }: { label: string; value: unknown; icon?: typeof User }) {
  return (
    <div className="member-field">
      <span className="member-field-label">{Icon ? <Icon size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} /> : null}{label}</span>
      <span className="member-field-value">{formatValue(value)}</span>
    </div>
  )
}
