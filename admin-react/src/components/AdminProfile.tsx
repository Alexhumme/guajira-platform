import { useEffect, useState } from 'react'
import {
  User, Mail, Phone, ShieldCheck, Calendar, Clock, Hash, Activity, Shield, Pencil, KeyRound, Trash2,
  ChevronLeft, ChevronRight, Copy, CheckCircle2, Building2, Users,
} from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'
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
  admin: AdminUser
  onBack: () => void
  onClose?: () => void
  onEdit?: (admin: AdminUser) => void
  onDelete?: (admin: AdminUser) => void
  /** `Resetear clave`. */
  onResetPassword?: (admin: AdminUser) => void
  /** `Suspender` / activar acceso. */
  onToggleActive?: (admin: AdminUser, active: boolean) => void
  /** Número de admins internos (resumen del módulo). */
  adminsTotal?: number
  /** Volver al listado. */
  onOpenDirectory?: () => void
}

const PERMISOS = ['Monitoreo y evaluación', 'Gestión de comunidades', 'Edición de miembros', 'Configuración del sistema']

/** Vista detalle de administrador (propuesta "Perfil de Administrador"). */
export function AdminProfile({
  admin, onBack, onClose, onEdit, onDelete, onResetPassword, onToggleActive, adminsTotal, onOpenDirectory,
}: AdminProfileProps) {
  const id = admin.id_admin
  const [full, setFull] = useState<AdminUser>(admin)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let mounted = true
    if (id === undefined || id === null || id === '') { setFull(admin); return }
    setLoading(true)
    readJson<AdminUser[]>('/api/admins')
      .then((list) => { if (mounted) { const found = Array.isArray(list) ? list.find((a) => String(a.id_admin) === String(id)) : undefined; setFull((c) => ({ ...c, ...(found ?? {}) })) } })
      .catch(() => { if (mounted) setFull(admin) })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const fullName = [full.nombres, full.apellidos].filter(Boolean).join(' ').trim() || full.username || 'Administrador'
  const isActive = full.active === undefined ? true : Boolean(full.active === true || full.active === 1 || String(full.active) === '1')
  const username = full.username ?? ''
  const avatar = String(full.avatar_dir ?? '')
  const initials = fullName.split(/\s+/).slice(0, 2).map((p) => p.charAt(0)).join('').toUpperCase() || 'A'
  const idRegistro = full.id_admin !== undefined ? String(full.id_admin).padStart(4, '0') : '—'

  function copy(text: string) { if (text) void navigator.clipboard?.writeText(text) }

  return (
    <div className="admin-profile panel-card">
      {/* Encabezado contextual */}
      <header className="admin-profile-context">
        <div>
          <nav className="admin-profile-breadcrumb">
            <span className="admin-bc-root">Sistema</span>
            <span className="admin-bc-sep">/</span>
            <button type="button" className="admin-bc-link" onClick={onOpenDirectory ?? onBack}>Administradores</button>
            <span className="admin-bc-sep">/</span>
            <span className="admin-bc-current">@{username || idRegistro}</span>
          </nav>
          <div className="admin-profile-title-row">
            <h1>Perfil de Administrador</h1>
            <span className="admin-live"><span className="dot" /> Datos en vivo</span>
          </div>
          <p className="muted">Gestión de credenciales, permisos de acceso y auditoría de cuenta interna.</p>
        </div>
        <div className="admin-profile-context-right">
          {typeof adminsTotal === 'number' ? <span className="admin-summary"><span className="muted">Usuarios internos:</span> <strong>{adminsTotal} activos</strong></span> : null}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBack}><ChevronLeft size={14} /> Volver</button>
        </div>
      </header>

      {/* Tarjeta principal */}
      <section className="admin-profile-card">
        {/* Hero */}
        <div className="admin-profile-hero">
          <div className="admin-profile-hero-main">
            <span className="admin-avatar">
              {avatar ? <img src={resolveApiPath(avatar)} alt={fullName} /> : initials}
            </span>
            <div className="admin-profile-identity">
              <div className="admin-profile-name-row">
                <h2>{fullName}</h2>
                <span className={`member-badge ${isActive ? 'badge-ok' : 'badge-muted'}`}><span className="dot" /> {isActive ? 'Activo' : 'Inactivo'}</span>
                <span className="member-badge badge-role"><Shield size={12} /> Administrador General</span>
              </div>
              <div className="admin-profile-sub">
                {username ? <span className="admin-handle">@{username}</span> : null}
                <span className="admin-sep">•</span>
                <span><Hash size={12} /> ID Interno: <strong>{idRegistro}</strong></span>
                {full.updated_at ? <><span className="admin-sep">•</span><span><Clock size={12} /> Actualizado: {formatDateLong(full.updated_at)}</span></> : null}
              </div>
            </div>
          </div>

          <div className="admin-profile-actions">
            {onEdit ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => onEdit(full)}><Pencil size={13} /> Editar datos</button> : null}
            {onResetPassword ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => onResetPassword(full)}><KeyRound size={13} /> <span className="hidden-sm">Resetear clave</span></button> : null}
            {onDelete ? <button type="button" className="btn btn-destructive btn-sm" title="Eliminar administrador" onClick={() => onDelete(full)}><Trash2 size={14} /></button> : null}
          </div>
        </div>

        {/* 2 columnas */}
        <div className="admin-profile-cols">
          {/* Izquierda */}
          <div className="admin-profile-main">
            <div className="admin-block">
              <h3 className="admin-block-title"><User size={14} /> Datos Personales</h3>
              <div className="admin-field-grid admin-field-grid-3">
                <div className="admin-field"><span className="admin-field-label">Nombres</span><span className="admin-field-value">{formatValue(full.nombres)}</span></div>
                <div className="admin-field"><span className="admin-field-label">Apellidos</span><span className="admin-field-value">{formatValue(full.apellidos)}</span></div>
                <div className="admin-field">
                  <span className="admin-field-label">Usuario</span>
                  <span className="admin-field-value admin-field-copy"><span className="truncate">{formatValue(full.username)}</span><button type="button" title="Copiar usuario" onClick={() => copy(username)}><Copy size={12} /></button></span>
                </div>
              </div>
            </div>

            <div className="admin-block">
              <h3 className="admin-block-title"><Mail size={14} /> Canales de Contacto</h3>
              <div className="admin-field-grid admin-field-grid-2">
                <div className="admin-field">
                  <span className="admin-field-label">Correo electrónico</span>
                  <span className="admin-field-value admin-field-copy"><span className="truncate">{formatValue(full.correo)}</span><button type="button" title="Copiar correo" onClick={() => copy(full.correo ?? '')}><Copy size={12} /></button></span>
                  {full.correo ? <span className="admin-field-sub ok"><CheckCircle2 size={11} /> Verificado para notificaciones</span> : null}
                </div>
                <div className="admin-field">
                  <span className="admin-field-label">Teléfono móvil</span>
                  <span className="admin-field-value admin-field-copy"><span>{formatValue(full.telefono)}</span><button type="button" title="Copiar teléfono" onClick={() => copy(full.telefono ?? '')}><Copy size={12} /></button></span>
                  <span className="admin-field-sub">Contacto directo</span>
                </div>
              </div>
            </div>

            <div className="admin-block">
              <div className="admin-block-head"><h3 className="admin-block-title"><ShieldCheck size={14} /> Alcance de Permisos del Rol</h3><span className="admin-field-sub ok">Acceso total</span></div>
              <div className="admin-permisos">
                {PERMISOS.map((perm) => <span key={perm} className="admin-permiso">✓ {perm}</span>)}
              </div>
            </div>
          </div>

          {/* Derecha */}
          <div className="admin-profile-aside">
            <div className="admin-block admin-audit">
              <h3 className="admin-block-title"><Shield size={14} /> Estado y Auditoría de Cuenta</h3>
              <div className="admin-audit-grid">
                <div className="admin-field"><span className="admin-field-label"><Hash size={11} /> ID Registro</span><span className="admin-field-value serif">{formatValue(full.id_admin)}</span></div>
                <div className="admin-field"><span className="admin-field-label"><Activity size={11} /> Estado</span><span className={`admin-status ${isActive ? 'ok' : 'off'}`}><span className="dot" /> {isActive ? 'Activo' : 'Inactivo'}</span></div>
                <div className="admin-field"><span className="admin-field-label"><Calendar size={11} /> Creada</span><span className="admin-field-value">{full.created_at ? formatDateLong(full.created_at) : '—'}</span></div>
                <div className="admin-field"><span className="admin-field-label"><Clock size={11} /> Actualizada</span><span className="admin-field-value">{full.updated_at ? formatDateLong(full.updated_at) : '—'}</span></div>
              </div>

              {onToggleActive ? (
                <div className="admin-access">
                  <div><p className="admin-access-title">Acceso al panel</p><p className="admin-field-sub">{isActive ? 'El usuario puede iniciar sesión normalmente.' : 'El usuario no puede acceder al panel.'}</p></div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => onToggleActive(full, !isActive)}>{isActive ? 'Suspender' : 'Activar'}</button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {loading ? <div className="empty-state">Cargando perfil…</div> : null}
    </div>
  )
}

