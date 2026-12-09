import { useEffect, useState } from 'react'
import { Eye, Pencil, Tag, Trash2, User } from 'lucide-react'
import { readJson, resolveAssetPath } from '../lib/api'
import { formatCurrency } from '../lib/utils'
import { ActionButton } from './ActionButton'

type ProductCardProps = {
  product: Record<string, unknown>
  onView: () => void
  onEdit?: () => void
  onDelete?: () => void
}

/**
 * Tarjeta de producto para la vista de tarjetas del admin.
 * Replica la estructura de la tarjeta de la web pública
 * (web/components/publications/product-card.tsx) con el design system del panel:
 * portada cuadrada con insignia de categoría, nombre, artesano, precio y
 * botones de acción circulares en el pie.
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
    return () => {
      cancelled = true
    }
  }, [idProducto])

  const nombre = String(product.nombre ?? '').trim() || 'Sin nombre'
  const miembro = String(product.miembro ?? '').trim()
  const tipo = String(product.tipo_producto ?? '').trim()
  const visible = Boolean(product.visibilidad)
  const cover = media[0] ? resolveAssetPath(media[0]) : ''

  return (
    <article className="post-card product-card">
      <div className="card-cover">
        {cover ? (
          <img src={cover} alt={nombre} loading="lazy" />
        ) : (
          <span className="card-cover-placeholder" aria-hidden="true">
            <Tag size={24} />
          </span>
        )}
        {tipo ? <span className="card-badge">{tipo}</span> : null}
        <span className={`card-badge card-status${visible ? '' : ' is-hidden'}`}>
          {visible ? 'Visible' : 'Oculto'}
        </span>
      </div>

      <div className="post-card-body">
        <h3 className="card-title">{nombre}</h3>
        {miembro ? (
          <p className="card-sub">
            <User size={12} /> {miembro}
          </p>
        ) : null}
        <p className="card-price">{formatCurrency(product.precio)}</p>
      </div>

      <footer className="post-card-footer end">
        <div className="row-actions">
          <ActionButton label="Ver" icon={Eye} onClick={onView} />
          {onEdit ? <ActionButton label="Editar" icon={Pencil} onClick={onEdit} /> : null}
          {onDelete ? <ActionButton label="Eliminar" icon={Trash2} variant="destructive" onClick={onDelete} /> : null}
        </div>
      </footer>
    </article>
  )
}
