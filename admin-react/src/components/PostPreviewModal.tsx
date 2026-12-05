import type { ReactNode } from 'react'
import { resolveApiPath } from '../lib/api'
import { formatCurrency, formatDate } from '../lib/utils'

type PostPreviewModalProps = {
  post: Record<string, unknown>
  media: string[]
  loading: boolean
  /** Título del modal (varía según la sección: post, producto o ruta) */
  title?: string
  onClose: () => void
}

export function PostPreviewModal({ post, media, loading, title = 'Preview del post', onClose }: PostPreviewModalProps) {
  const avatarSrc = post.avatar_dir ? resolveApiPath(String(post.avatar_dir)) : ''
  const author = String(post.miembro ?? post.nombre ?? '').trim()
  const name = String(post.nombre ?? '').trim()
  const subtitle = [
    String(post.comunidad ?? '').trim(),
    post.fecha_registro ? formatDate(String(post.fecha_registro)) : '',
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card preview-modal">
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose}>Cerrar</button>
        </div>
        <div className="preview-card-body">
          <div className="preview-header">
            <div className="preview-avatar">
              {avatarSrc ? <img src={avatarSrc} alt="Avatar" /> : <span>{author.charAt(0).toUpperCase() || 'P'}</span>}
            </div>
            <div>
              <p className="preview-author">{author}</p>
              {subtitle ? <p className="preview-subtitle">{subtitle}</p> : null}
            </div>
          </div>
          {/* Nombre del registro cuando el autor es otra cosa (ej. producto) */}
          {name && author && name !== author ? <p className="preview-name">{name}</p> : null}
          {post.descripcion ? <p className="preview-description">{String(post.descripcion)}</p> : null}
          <div className="preview-info">
            {post.likes !== undefined && post.likes !== null ? <span>Likes: {String(post.likes)}</span> : null}
            {post.precio !== undefined && post.precio !== null ? (
              <span>Precio: {formatCurrency(post.precio)}</span>
            ) : null}
            <span>{post.visibilidad ? 'Visible' : 'No visible'}</span>
          </div>
          {loading ? (
            <div className="empty-state">Cargando recursos...</div>
          ) : media.length ? (
            <div className="preview-gallery">
              <div className="preview-main-media">
                {media[0].match(/\.(mp4|webm|mov|ogg)$/i) ? (
                  <video src={resolveApiPath(String(media[0]))} controls className="preview-main-video" />
                ) : (
                  <img src={resolveApiPath(String(media[0]))} alt="Recurso principal" />
                )}
              </div>
              {media.length > 1 ? (
                <div className="preview-thumbs">
                  {media.slice(1).map((mediaItem) => (
                    <div key={mediaItem} className="preview-thumb">
                      {mediaItem.match(/\.(mp4|webm|mov|ogg)$/i) ? (
                        <video src={resolveApiPath(String(mediaItem))} muted className="preview-thumb-video" />
                      ) : (
                        <img src={resolveApiPath(String(mediaItem))} alt="Recurso" />
                      )}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="empty-state">No hay recursos para este registro.</div>
          )}
        </div>
      </div>
    </div>
  )
}
