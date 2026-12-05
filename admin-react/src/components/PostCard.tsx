import { useEffect, useState } from 'react'
import { CalendarDays, Eye, Film, Heart, MapPin, Pencil, Trash2, User } from 'lucide-react'
import { readJson, resolveAssetPath } from '../lib/api'
import { ActionButton } from './ActionButton'

type PostCardProps = {
  post: Record<string, unknown>
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}

const isVideoMedia = (src: string) => /\.(mp4|webm|mov|ogg)$/i.test(src)

// Evita el desfase de zona horaria: toma solo la parte de fecha
// ('YYYY-MM-DD' o ISO '...T00:00:00.000Z') y la interpreta al mediodía local.
function formatDate(value: unknown): string {
  const raw = String(value ?? '').trim()
  if (!raw) return ''
  const datePart = /^(\d{4}-\d{2}-\d{2})/.exec(raw)
  const date = datePart ? new Date(`${datePart[1]}T12:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' })
}

/**
 * Tarjeta de post para la vista de tarjetas del admin.
 * Replica la estructura de la tarjeta de la web pública
 * (web/components/publications/publication-card.tsx) con el design system del panel.
 */
export function PostCard({ post, onView, onEdit, onDelete }: PostCardProps) {
  const [media, setMedia] = useState<string[]>([])
  const [activeIndex, setActiveIndex] = useState(0)

  const idPost = String(post.id_post ?? '')

  useEffect(() => {
    if (!idPost) return
    let cancelled = false
    readJson<Array<{ media_dir?: string }>>(`/api/posts/${idPost}/media`)
      .then((rows) => {
        if (cancelled || !Array.isArray(rows)) return
        setMedia(rows.map((item) => String(item.media_dir ?? '')).filter(Boolean))
      })
      .catch(() => {
        if (!cancelled) setMedia([])
      })
    return () => {
      cancelled = true
    }
  }, [idPost])

  const author = String(post.miembro ?? '').trim() || 'Sin autor'
  const community = String(post.comunidad ?? '').trim()
  const description = String(post.descripcion ?? '').trim()
  const likes = Number(post.likes ?? 0)
  const fecha = formatDate(post.fecha_registro ?? post.created_at)

  const initials = author
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase()

  const activeMedia = media[activeIndex] ?? ''
  const hasMultiple = media.length > 1

  return (
    <article className="post-card">
      <header className="post-card-header">
        <span className="post-card-avatar" aria-hidden="true">
          {initials || <User size={18} />}
        </span>
        <div className="post-card-meta">
          <p className="post-card-author">{author}</p>
          <p className="post-card-sub">
            {community ? (
              <span>
                <MapPin size={12} /> {community}
              </span>
            ) : null}
            {fecha ? (
              <span>
                <CalendarDays size={12} /> {fecha}
              </span>
            ) : null}
          </p>
        </div>
      </header>

      <div className="post-card-body">
        {description ? <p className="post-card-text">{description}</p> : null}

        {activeMedia ? (
          <div className={`post-card-media${hasMultiple ? ' multiple' : ''}`}>
            {isVideoMedia(activeMedia) ? (
              <video src={resolveAssetPath(activeMedia)} controls preload="metadata" />
            ) : (
              <img src={resolveAssetPath(activeMedia)} alt={description.slice(0, 80) || 'Recurso del post'} loading="lazy" />
            )}
          </div>
        ) : null}

        {hasMultiple ? (
          <div className="post-card-thumbs">
            {media.map((item, index) => (
              <button
                key={`${item}-${index}`}
                type="button"
                className={index === activeIndex ? 'active' : ''}
                onClick={() => setActiveIndex(index)}
                aria-label={`Recurso ${index + 1} de ${media.length}`}
              >
                {isVideoMedia(item) ? (
                  <Film size={14} />
                ) : (
                  <img src={resolveAssetPath(item)} alt="" loading="lazy" />
                )}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <footer className="post-card-footer">
        <span className="post-card-likes" title={`${likes} likes`}>
          <Heart size={14} /> {likes}
        </span>
        <div className="row-actions">
          <ActionButton label="Ver" icon={Eye} onClick={onView} />
          <ActionButton label="Editar" icon={Pencil} onClick={onEdit} />
          <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={onDelete} />
        </div>
      </footer>
    </article>
  )
}
