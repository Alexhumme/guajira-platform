import { useEffect, useState } from 'react'
import { Building2, Eye, Image as ImageIcon, Pencil, Tag, Trash2, User } from 'lucide-react'
import { readJson, resolveAssetPath } from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { ActionButton } from './ActionButton'

type ProductCardProps = {
  product: Record<string, unknown>
  onView: () => void
  onEdit?: () => void
  onDelete?: () => void
}

function normalizeBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value === null || value === undefined || value === '') return false
  return ['1', 'true', 'yes', 'si', 'sí', 'on', 'visible'].includes(String(value).trim().toLowerCase())
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'A'
}

function text(value: unknown, fallback = ''): string {
  return String(value ?? '').trim() || fallback
}

function renderMemberAvatar(name: string, avatar: unknown) {
  const src = avatar ? resolveAssetPath(String(avatar)) : ''
  if (src) return <img className="product-member-avatar" src={src} alt={name || 'Miembro'} />
  return <span className="product-member-avatar product-avatar-fallback">{initials(name)}</span>
}

function renderCommunityLogo(name: string, logo: unknown) {
  const src = logo ? resolveAssetPath(String(logo)) : ''
  if (src) return <img className="product-community-logo" src={src} alt={name || 'Comunidad'} />
  return <span className="product-community-logo product-community-fallback"><Building2 size={12} /></span>
}

/**
 * Tarjeta de producto: portada, tipo, estado, descripción, autoría comunitaria,
 * precio y acciones. La primera imagen ordenada por `index` es la portada.
 */
export function ProductCard({ product, onView, onEdit, onDelete }: ProductCardProps) {
  const [media, setMedia] = useState<string[]>([])

  const idProducto = String(product.id_producto ?? '')

  useEffect(() => {
    if (!idProducto) return
    let cancelled = false
    readJson<Array<{ media_dir?: string }>>(`/api/productos/${idProducto}/media`)
      .then((rows) => {
        if (cancelled || !Array.isArray(rows)) return
        setMedia(rows.map((item) => String(item.media_dir ?? '')).filter(Boolean))
      })
      .catch(() => {
        if (!cancelled) setMedia([])
      })
    return () => { cancelled = true }
  }, [idProducto])

  const nombre = text(product.nombre, 'Sin nombre')
  const miembro = text(product.miembro)
  const comunidad = text(product.comunidad)
  const tipo = text(product.tipo_producto, 'Producto')
  const descripcion = text(product.descripcion)
  const visible = normalizeBoolean(product.visibilidad)
  const cover = media[0] ? resolveAssetPath(media[0]) : ''
  const memberAvatar = product.member_avatar ?? product.avatar_dir ?? product.miembro_avatar
  const communityLogo = product.community_logo ?? product.comunidad_logo
  const communityLocation = [
    text(product.community_municipio ?? product.municipio),
    text(product.community_departamento ?? product.departamento),
  ].filter(Boolean).join(', ')
  const imageCount = media.length

  return (
    <article className="post-card product-card">
      <div className="card-cover product-card-cover" onClick={onView} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onView() }}>
        {cover ? (
          <img src={cover} alt={nombre} loading="lazy" />
        ) : (
          <span className="card-cover-placeholder" aria-hidden="true">
            <ImageIcon size={24} />
            <Tag size={16} />
          </span>
        )}
        <span className="card-badge">{tipo}</span>
        <span className={`card-badge card-status${visible ? '' : ' is-hidden'}`}>
          {visible ? 'Visible' : 'Oculto'}
        </span>
        {imageCount ? (
          <span className="card-badge product-image-count" title={`${imageCount} imágenes`}>
            {imageCount} {imageCount === 1 ? 'foto' : 'fotos'}
          </span>
        ) : null}
      </div>

      <div className="post-card-body product-card-body">
        <div className="product-card-heading">
          <h3 className="card-title" onClick={onView}>{nombre}</h3>
          {descripcion ? <p className="product-card-description" title={descripcion}>{descripcion}</p> : null}
        </div>

        <div className="product-card-authorship" title="Origen y autoría comunitaria">
          <div className="product-authorship-main">
            <div className="product-member-stack">
              {renderMemberAvatar(miembro, memberAvatar)}
              {renderCommunityLogo(comunidad, communityLogo)}
            </div>
            <div className="product-authorship-text">
              <p className="product-member-name"><User size={12} /> {miembro || 'Miembro sin nombre'}</p>
              <p className="product-community-name"><Building2 size={12} /> {comunidad || 'Comunidad sin vincular'}</p>
              {communityLocation ? <p className="product-community-location">{communityLocation}</p> : null}
            </div>
          </div>
          {comunidad ? (
            <span className="product-community-chip" title={`Comunidad ${comunidad}`}>
              {renderCommunityLogo(comunidad, communityLogo)}
              <span>{comunidad}</span>
            </span>
          ) : null}
        </div>
      </div>

      <footer className="post-card-footer product-card-footer">
        <span className="card-price product-card-price">{formatCurrency(product.precio)}</span>
        <div className="row-actions">
          <ActionButton label="Ver" icon={Eye} onClick={onView} />
          {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={onEdit} /> : null}
          {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={onDelete} /> : null}
        </div>
      </footer>
    </article>
  )
}
