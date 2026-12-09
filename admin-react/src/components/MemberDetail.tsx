import { useEffect, useMemo, useState } from 'react'
import {
  FileText, ShoppingBag, User, Handshake, Users, Mail, Phone, Calendar, ShieldCheck,
  Building2, ChevronLeft, Pencil, Trash2, IdCard, UserCheck, Handshake as HandshakeIcon,
  CheckCircle2, Power, BadgeInfo, Contact, Clock,
} from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'
import type { ColumnDefinition } from '../types'
import { FilterableList } from './FilterableList'
import { PostCard } from './PostCard'
import { ProductCard } from './ProductCard'
import { ActionButton } from './ActionButton'
import { formatValue, formatDateLong, formatCurrency } from '../lib/utils'

type Member = Record<string, unknown> & { id_miembro: string | number }

type Representante = {
  id_miembro_representante: string
  id_asociacion: string
  id_miembro: string
  miembro?: string
  comunidad?: string
  asociacion_nombre?: string
  /** Logo de la asociación si lo tiene. */
  logo_dir?: string | null
}

const POST_COLUMNS: ColumnDefinition[] = [
  { key: 'descripcion', label: 'Descripción' },
  { key: 'comunidad', label: 'Comunidad' },
  { key: 'likes', label: 'Likes' },
]
const PRODUCT_COLUMNS: ColumnDefinition[] = [
  { key: 'nombre', label: 'Producto' },
  { key: 'tipo_producto', label: 'Tipo' },
  { key: 'comunidad', label: 'Comunidad' },
  { key: 'precio', label: 'Precio' },
  { key: 'visibilidad', label: 'Visible' },
]

type MemberDetailProps = {
  member: Member
  onClose?: () => void
  onBack?: () => void
  onEdit?: (member: Member) => void
  onDelete?: (member: Member) => void
  /** Al hacer click en la comunidad del miembro → abre el detalle de la comunidad. */
  onCommunityClick?: (communityId: string | number, communityName: string) => void
  /** Al hacer click en la comunidad de la tarjeta de contacto → abre el detalle de la comunidad. */
  onContactCommunityClick?: (communityId: string | number, communityName: string) => void
  /** Posts tab card actions + add. */
  onPostView?: (row: Record<string, unknown>) => void
  onPostEdit?: (row: Record<string, unknown>) => void
  onPostDelete?: (row: Record<string, unknown>) => void
  onAddPost?: () => void
  /** Productos tab card actions + add. */
  onProductView?: (row: Record<string, unknown>) => void
  onProductEdit?: (row: Record<string, unknown>) => void
  onProductDelete?: (row: Record<string, unknown>) => void
  onAddProduct?: () => void
  /** Clave de recarga: al cambiar, re-carga posts/productos/asociaciones. */
  refreshKey?: number | string
  /** Click en asociación (tarjeta representante) → vista detalle de asociación. */
  onAssociationClick?: (associationId: string | number, associationName: string) => void
}

/** Vista de detalle de miembro (rediseño): hero + tabs Datos / Posts / Productos. */
export function MemberDetail({
  member, onClose, onBack, onEdit, onDelete, onCommunityClick, onContactCommunityClick,
  onPostView, onPostEdit, onPostDelete, onAddPost, onProductView, onProductEdit, onProductDelete, onAddProduct, refreshKey, onAssociationClick,
}: MemberDetailProps) {
  const memberId = String(member.id_miembro)
  const [activeTab, setActiveTab] = useState<'datos' | 'posts' | 'productos'>('datos')
  const [posts, setPosts] = useState<Record<string, unknown>[]>([])
  const [productos, setProductos] = useState<Record<string, unknown>[]>([])
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    setLoading(true)

    async function load() {
      try {
        const [postsData, productosData, asociacionesData] = await Promise.all([
          readJson<Record<string, unknown>[]>('/api/posts').catch(() => [] as Record<string, unknown>[]),
          readJson<Record<string, unknown>[]>('/api/productos').catch(() => [] as Record<string, unknown>[]),
          readJson<Record<string, unknown>[]>('/api/asociaciones').catch(() => [] as Record<string, unknown>[]),
        ])

        const myPosts = postsData.filter((p) => String(p.id_miembro ?? '') === memberId)
        const myProductos = productosData.filter((p) => String(p.id_miembro ?? '') === memberId)

        const repLists = await Promise.all(
          (asociacionesData as Array<Record<string, unknown>>).map(async (asociacion) => {
            const id = String(asociacion.id_asociacion ?? '')
            if (!id) return [] as Representante[]
            const reps = await readJson<Representante[]>(`/api/asociaciones/${id}/representantes`).catch(() => [] as Representante[])
            return reps
              .filter((r) => String(r.id_miembro) === memberId)
              .map((r) => ({
                ...r,
                asociacion_nombre: String(asociacion.nombre ?? ''),
                logo_dir: (asociacion.logo_dir as string | null) ?? null,
              }))
          }),
        )
        const myRepresentantes = repLists.flat()

        if (!mounted) return
        setPosts(myPosts)
        setProductos(myProductos)
        setRepresentantes(myRepresentantes)
      } catch {
        if (mounted) { setPosts([]); setProductos([]); setRepresentantes([]) }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    void load()
    return () => { mounted = false }
  }, [memberId, refreshKey])

  const isRepresentante = representantes.length > 0
  const name = String(member.nombres ?? member.nombre ?? 'Miembro')
  const avatar = String(member.avatar_dir ?? '')
  const communityName = String(member.comunidad ?? '')
  const communityId = member.id_comunidad
  const communityMunicipio = String(member.municipio ?? member.municipio_nombre ?? '')
  const isActivo = String(member.status ?? 'activo').toLowerCase() !== 'inactivo' && member.status !== false && member.status !== 0
  const rol = String(member.rol ?? 'Miembro')

  const phone = formatPhone(member.numero_contacto)
  const email = String(member.correo ?? '').trim()
  const cedula = String(member.cedula ?? '')
  const genero = String(member.genero ?? '')
  const birth = member.fecha_nacimiento ? formatDateLong(member.fecha_nacimiento) : ''
  const registrado = member.fecha_registro ? formatDateLong(member.fecha_registro) : (member.created_at ? formatDateLong(member.created_at) : '')

  function goCommunity(cb?: (id: string | number, name: string) => void) {
    if (!cb || communityId === null || communityId === undefined || communityId === '') return
    cb(communityId as string | number, communityName)
  }

  return (
    <div className="member-detail panel-card">
      {/* Hero del miembro */}
      <div className="member-detail-hero">
        <div className="member-detail-hero-main">
          <ActionButton label="Volver al listado" icon={ChevronLeft} onClick={onBack ?? onClose} />

          <div className="member-detail-avatar">
            {avatar ? <img src={resolveApiPath(avatar)} alt={name} /> : <span>{name.charAt(0).toUpperCase() || 'U'}</span>}
            <span className={`member-detail-status-dot ${isActivo ? 'is-active' : 'is-inactive'}`} />
          </div>

          <div className="member-detail-identity">
            {communityName ? (
              <button type="button" className="member-detail-breadcrumb" onClick={() => goCommunity(onCommunityClick ?? onContactCommunityClick)}>
                {communityName}
              </button>
            ) : null}
            <div className="member-detail-name-row">
              <h2>{name}</h2>
              <span className={`member-badge ${isActivo ? 'badge-ok' : 'badge-muted'}`}>
                <span className="dot" /> {isActivo ? 'Activo' : 'Inactivo'}
              </span>
              <span className="member-badge badge-role"><UserCheck size={12} /> {rol}</span>
            </div>
            <div className="member-detail-sub">
              {communityName ? (
                <button type="button" className="member-community-link" onClick={() => goCommunity(onCommunityClick ?? onContactCommunityClick)}>
                  <Building2 size={13} /> {communityName}
                </button>
              ) : null}
              {cedula ? <span><IdCard size={13} /> CC {cedula}</span> : null}
              {registrado ? <span><Calendar size={13} /> Registrado el {registrado}</span> : null}
            </div>
          </div>
        </div>

        <div className="member-detail-actions">
          {onEdit ? <ActionButton label="Editar perfil" icon={Pencil} onClick={() => onEdit(member)} /> : null}
          {onDelete ? <ActionButton label="Eliminar miembro" icon={Trash2} variant="destructive" onClick={() => onDelete(member)} /> : null}
        </div>
      </div>

      {/* Tabs */}
      <nav className="member-detail-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={activeTab === 'datos'} className={`member-detail-tab ${activeTab === 'datos' ? 'active' : ''}`} onClick={() => setActiveTab('datos')}>
          <User size={15} /> Datos personales
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'posts'} className={`member-detail-tab ${activeTab === 'posts' ? 'active' : ''}`} onClick={() => setActiveTab('posts')}>
          <FileText size={15} /> Posts <span className="member-tab-count">{posts.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'productos'} className={`member-detail-tab ${activeTab === 'productos' ? 'active' : ''}`} onClick={() => setActiveTab('productos')}>
          <ShoppingBag size={15} /> Productos <span className="member-tab-count">{productos.length}</span>
        </button>
      </nav>

      <div className="member-detail-body" role="tabpanel">
        {activeTab === 'datos' ? renderDatos({
          cedula, genero, birth, communityName, communityMunicipio, communityId, phone, email, registrado, isRepresentante, representantes, name,
          postsCount: posts.length, productosCount: productos.length,
          onCommunityClick: () => goCommunity(onContactCommunityClick ?? onCommunityClick),
          onAssociationClick,
          onTabChange: setActiveTab,
        }) : null}

        {activeTab === 'posts' ? renderPosts(posts, loading, name, {
        onView: (row) => onPostView?.(row),
        onEdit: onPostEdit ? (row) => onPostEdit(row) : undefined,
        onDelete: onPostDelete ? (row) => onPostDelete(row) : undefined,
        onAdd: onAddPost,
      }) : null}
        {activeTab === 'productos' ? renderProductos(productos, loading, {
        onView: (row) => onProductView?.(row),
        onEdit: onProductEdit ? (row) => onProductEdit(row) : undefined,
        onDelete: onProductDelete ? (row) => onProductDelete(row) : undefined,
        onAdd: onAddProduct,
      }) : null}
      </div>
    </div>
  )
}

type DatosProps = {
  cedula: string; genero: string; birth: string; communityName: string; communityMunicipio: string
  communityId: string | number | null | undefined; phone: string | null; email: string; registrado: string
  isRepresentante: boolean; representantes: Representante[]; name: string
  postsCount: number; productosCount: number
  onCommunityClick: () => void
  onAssociationClick?: (associationId: string | number, associationName: string) => void
  onTabChange: (tab: 'datos' | 'posts' | 'productos') => void
}

function renderDatos(p: DatosProps) {
  return (
    <div className="member-datos-grid">
      <div className="member-datos-main">
        {/* Identificación y Perfil */}
        <div className="member-block">
          <h3 className="member-block-title"><BadgeInfo size={15} /> Identificación y Perfil</h3>
          <div className="member-field-grid">
            <div className="member-field">
              <span className="member-field-label">Cédula</span>
              <span className="member-field-value">{p.cedula || '—'}</span>
            </div>
            <div className="member-field">
              <span className="member-field-label">Género</span>
              <span className="member-field-value">{p.genero || '—'}</span>
            </div>
            <div className="member-field">
              <span className="member-field-label">Fecha de nacimiento</span>
              <span className="member-field-value">{p.birth || 'No registrada'}</span>
            </div>
          </div>
        </div>

        {/* Contacto y Vinculación Comunitaria */}
        <div className="member-block">
          <h3 className="member-block-title"><Contact size={15} /> Contacto y Vinculación Comunitaria</h3>
          <div className="member-field-grid">
            <button type="button" className="member-field member-field-clickable" onClick={p.onCommunityClick}>
              <span className="member-field-label">Comunidad</span>
              <span className="member-field-value member-community-value"><span className="dot dot-crimson" /> {p.communityName || '—'}</span>
              {p.communityMunicipio ? <span className="member-field-sub">{p.communityMunicipio}</span> : null}
            </button>
            <div className="member-field">
              <span className="member-field-label">Teléfono</span>
              {p.phone ? <span className="member-field-value">{p.phone}</span> : <span className="member-field-value muted-italic">Sin teléfono registrado</span>}
            </div>
            <div className="member-field">
              <span className="member-field-label">Correo electrónico</span>
              {p.email ? <span className="member-field-value break-all">{p.email}</span> : <span className="member-field-value muted-italic">No registrado</span>}
            </div>
          </div>
        </div>
      </div>

      <div className="member-datos-aside">
        {/* Representante de asociación */}
        <div className={`member-block representante-card ${p.isRepresentante ? 'is-representante' : ''}`}>
          <h3 className="member-block-title"><HandshakeIcon size={15} /> Representante de asociación</h3>
          {p.isRepresentante ? (
            <div className="representante-list-detailed">
              {p.representantes.map((rep) => (
                <div key={rep.id_miembro_representante} className="representante-assoc" onClick={() => p.onAssociationClick?.(rep.id_asociacion, rep.asociacion_nombre ?? '')} style={{ cursor: p.onAssociationClick ? 'pointer' : undefined }}>
                  {rep.logo_dir ? <img className="representante-logo" src={resolveApiPath(rep.logo_dir)} alt={rep.asociacion_nombre ?? 'Asociación'} /> : <span className="representante-logo placeholder"><Handshake size={14} /></span>}
                  <div className="representante-assoc-info">
                    <span className="representante-position">Representante</span>
                    <p className="representante-name">{rep.asociacion_nombre ?? rep.id_asociacion}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="representante-empty">
              <p>Este miembro no figura como representante legal o vocero de ninguna asociación.</p>
            </div>
          )}
        </div>

        {/* Actividad en plataforma */}
        <div className="member-block member-activity">
          <p className="member-activity-title">Actividad en plataforma</p>
          <div className="member-activity-grid">
            <button type="button" className="member-activity-card" onClick={() => p.onTabChange('posts')}>
              <strong>{p.postsCount}</strong><span>Posts publicados</span>
            </button>
            <button type="button" className="member-activity-card" onClick={() => p.onTabChange('productos')}>
              <strong>{p.productosCount}</strong><span>Productos activos</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function renderPosts(
  posts: Record<string, unknown>[],
  loading: boolean,
  name: string,
  handlers: { onView: (row: Record<string, unknown>) => void; onEdit?: (row: Record<string, unknown>) => void; onDelete?: (row: Record<string, unknown>) => void; onAdd?: () => void },
) {
  if (loading) return <div className="empty-state">Cargando posts…</div>
  return (
    <FilterableList
      rows={posts}
      columns={POST_COLUMNS}
      sectionKey="posts"
      title="Posts"
      subtitle={`Posts publicados por ${name}.`}
      emptyMessage={`${name} aún no ha creado publicaciones.`}
      canAdd={Boolean(handlers.onAdd)}
      onAdd={handlers.onAdd}
      renderItem={(post, i) => (
        <PostCard
          key={String(post.id_post ?? i)}
          post={post}
          onView={() => handlers.onView(post)}
          onEdit={handlers.onEdit ? () => handlers.onEdit?.(post) : undefined}
          onDelete={handlers.onDelete ? () => handlers.onDelete?.(post) : undefined}
        />
      )}
    />
  )
}

function renderProductos(
  productos: Record<string, unknown>[],
  loading: boolean,
  handlers: { onView: (row: Record<string, unknown>) => void; onEdit?: (row: Record<string, unknown>) => void; onDelete?: (row: Record<string, unknown>) => void; onAdd?: () => void },
) {
  if (loading) return <div className="empty-state">Cargando productos…</div>
  return (
    <FilterableList
      rows={productos}
      columns={PRODUCT_COLUMNS}
      sectionKey="productos"
      title="Productos"
      subtitle="Productos del miembro."
      emptyMessage="Este miembro no tiene productos."
      canAdd={Boolean(handlers.onAdd)}
      onAdd={handlers.onAdd}
      renderItem={(producto, i) => (
        <ProductCard
          key={String(producto.id_producto ?? i)}
          product={producto}
          onView={() => handlers.onView(producto)}
          onEdit={handlers.onEdit ? () => handlers.onEdit?.(producto) : undefined}
          onDelete={handlers.onDelete ? () => handlers.onDelete?.(producto) : undefined}
        />
      )}
    />
  )
}

function formatPhone(phone: unknown): string | null {
  if (!phone) return null
  const clean = String(phone).replace(/\D/g, '')
  if (clean.length === 10) return `${clean.slice(0, 3)} ${clean.slice(3, 6)} ${clean.slice(6)}`
  return String(phone)
}
