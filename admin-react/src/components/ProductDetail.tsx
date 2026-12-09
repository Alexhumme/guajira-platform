import { useEffect, useState } from 'react'
import {
  Building2, Calendar, ChevronLeft, ChevronRight, Film, Package, Pencil, Trash2, User, X,
} from 'lucide-react'
import { resolveApiPath } from '../lib/api'
import { formatCurrency, formatDateLong } from '../lib/utils'

export type ProductDetailProps = {
  product: Record<string, unknown>
  media: string[]
  loading?: boolean
  canMutate?: boolean
  onClose: () => void
  onEdit?: () => void
  onDelete?: () => void
  onToggleVisibility?: () => void
}

function normalizeBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value === null || value === undefined || value === '') return false
  return ['1', 'true', 'yes', 'si', 'sí', 'on', 'visible'].includes(String(value).trim().toLowerCase())
}

function text(value: unknown, fallback = ''): string {
  return String(value ?? '').trim() || fallback
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase() || 'A'
}

function renderMemberAvatar(name: string, avatar: unknown) {
  const src = avatar ? resolveApiPath(String(avatar)) : ''
  if (src) return <img src={src} alt={name || 'Miembro'} />
  return <span className="product-member-avatar product-avatar-fallback">{initials(name)}</span>
}

function renderCommunityLogo(name: string, logo: unknown) {
  const src = logo ? resolveApiPath(String(logo)) : ''
  if (src) return <img src={src} alt={name || 'Comunidad'} />
  return <span className="product-community-logo product-community-fallback"><Building2 size={14} /></span>
}

function isVideoMedia(src: string): boolean {
  return /^data:video\//i.test(src) || /\.(mp4|webm|mov|ogg)$/i.test(src)
}

function resolveMediaSrc(src: string): string {
  if (!src) return ''
  if (src.startsWith('data:') || /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(src)) return src
  return resolveApiPath(src)
}

export function ProductDetail({ product, media, loading = false, canMutate = false, onClose, onEdit, onDelete, onToggleVisibility }: ProductDetailProps) {
  const [active, setActive] = useState(0)
  const idProducto = String(product.id_producto ?? '')
  const nombre = text(product.nombre, 'Producto sin nombre')
  const miembro = text(product.miembro, 'Miembro sin nombre')
  const memberRole = text(product.member_role ?? product.miembro_rol ?? product.rol ?? product.rol_nombre, 'Miembro de la comunidad')
  const memberAvatar = product.member_avatar ?? product.avatar_dir ?? product.miembro_avatar
  const comunidad = text(product.comunidad, 'Comunidad sin vincular')
  const communityLogo = product.community_logo ?? product.comunidad_logo
  const communityLocation = [
    text(product.community_municipio ?? product.municipio),
    text(product.community_departamento ?? product.departamento),
  ].filter(Boolean).join(', ') || 'Riohacha, La Guajira'
  const tipo = text(product.tipo_producto, 'Producto')
  const descripcion = text(product.descripcion, 'Sin descripción.')
  const visible = normalizeBoolean(product.visibilidad)
  const updatedAt = product.updated_at ?? product.updatedAt ?? product.fecha_registro ?? product.created_at
  const price = product.precio ?? 0

  const renderedImages = media.map((item) => String(item)).filter(Boolean)
  const activeIndex = renderedImages.length ? Math.min(active, renderedImages.length - 1) : 0
  const activeMedia = renderedImages[activeIndex] ?? ''
  const activeSrc = resolveMediaSrc(activeMedia)
  const idLabel = `Producto #${idProducto ? String(idProducto).padStart(2, '0') : '—'}`

  useEffect(() => { setActive(0) }, [idProducto, media])

  function stepImage(delta: number) {
    if (renderedImages.length <= 1) return
    setActive((current) => (current + delta + renderedImages.length) % renderedImages.length)
  }

  return (
    <div className="product-detail-modal" role="dialog" aria-modal="true">
      <div className="product-detail-card">
        <header className="product-detail-header">
          <div className="product-detail-header-left">
            <span className="product-detail-type-badge">{tipo}</span>
            <span className="product-detail-id">{idLabel}</span>
          </div>
          <div className="product-detail-header-actions">
            {canMutate && onEdit ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onEdit}><Pencil size={13} /> Editar</button>
            ) : null}
            <button type="button" className="product-detail-icon-btn" onClick={onClose} aria-label="Cerrar"><X size={18} /></button>
          </div>
        </header>

        <div className="product-detail-body">
          <section className="product-detail-gallery">
            <div className="product-detail-main-image">
              {activeMedia ? (
                isVideoMedia(activeMedia) ? (
                  <video src={activeSrc} controls />
                ) : (
                  <img src={activeSrc} alt={`Imagen principal de ${nombre}`} />
                )
              ) : (
                <span className="card-cover-placeholder" aria-hidden="true"><Package size={36} /></span>
              )}

              {renderedImages.length > 1 ? (
                <>
                  <button type="button" className="product-detail-nav prev" onClick={() => stepImage(-1)} aria-label="Imagen anterior"><ChevronLeft size={16} /></button>
                  <button type="button" className="product-detail-nav next" onClick={() => stepImage(1)} aria-label="Imagen siguiente"><ChevronRight size={16} /></button>
                </>
              ) : null}

              {renderedImages.length ? <span className="product-detail-counter">{activeIndex + 1} / {renderedImages.length}</span> : null}
            </div>

            {renderedImages.length ? (
              <div className="product-detail-thumbnails">
                {renderedImages.map((img, index) => (
                  <button
                    key={`${img}-${index}`}
                    type="button"
                    onClick={() => setActive(index)}
                    className={`product-detail-thumb ${index === activeIndex ? 'active' : ''}`}
                    aria-label={`Ver recurso ${index + 1}`}
                  >
                    {index === 0 ? <span className="product-cover-mini-badge">Portada</span> : null}
                    {isVideoMedia(img) ? (
                      <video src={resolveMediaSrc(img)} muted />
                    ) : (
                      <img src={resolveMediaSrc(img)} alt="" />
                    )}
                  </button>
                ))}
              </div>
            ) : null}
          </section>

          <section className="product-detail-info">
            <div className="product-detail-title-block">
              <div className="product-detail-vis-row">
                <span className={`product-detail-vis ${visible ? 'is-visible' : 'is-hidden'}`}>
                  <span className="dot" /> {visible ? 'Visible en catálogo' : 'No visible (Oculto)'}
                </span>
                {updatedAt ? <span className="product-detail-date"><Calendar size={12} /> Actualizado: {formatDateLong(String(updatedAt))}</span> : null}
              </div>

              <h2>{nombre}</h2>
              <p className="product-detail-price">{formatCurrency(price)} <span>COP</span></p>
            </div>

            <div className="product-detail-description">
              <span>Descripción del producto</span>
              <p>{descripcion}</p>
            </div>

            <div className="product-detail-origin">
              <span className="product-detail-origin-title">Origen y autoría comunitaria</span>
              <div className="product-detail-origin-grid">
                <div className="product-detail-origin-card">
                  <span className="product-detail-origin-logo">{renderMemberAvatar(miembro, memberAvatar)}</span>
                  <div>
                    <p className="product-detail-origin-kicker">Publicado por</p>
                    <p className="product-detail-origin-name">{miembro}</p>
                    <p className="product-detail-origin-meta">{memberRole}</p>
                  </div>
                </div>

                <div className="product-detail-origin-card">
                  <span className="product-detail-origin-logo">{renderCommunityLogo(comunidad, communityLogo)}</span>
                  <div>
                    <p className="product-detail-origin-kicker">Comunidad</p>
                    <p className="product-detail-origin-name">{comunidad}</p>
                    <p className="product-detail-origin-meta">{communityLocation}</p>
                  </div>
                </div>
              </div>
            </div>

            {loading ? <div className="empty-state"><Film size={14} /> Cargando recursos...</div> : null}

            <div className="product-detail-footer">
              {canMutate && onToggleVisibility ? (
                <button type="button" className="btn btn-secondary product-detail-toggle" onClick={onToggleVisibility}>
                  {visible ? 'Ocultar' : 'Publicar'} <span>Cambiar visibilidad</span>
                </button>
              ) : null}
              {canMutate && onDelete ? <button type="button" className="btn btn-destructive btn-sm" onClick={onDelete}><Trash2 size={14} /> Eliminar</button> : null}
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>Cerrar</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
