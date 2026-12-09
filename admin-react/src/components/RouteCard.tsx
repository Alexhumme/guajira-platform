import { useEffect, useState } from 'react'
import { Clock, Eye, Gauge, MapPin, Pencil, Route as RouteIcon, Trash2 } from 'lucide-react'
import { readJson, resolveAssetPath } from '../lib/api'
import { ActionButton } from './ActionButton'

type RouteCardProps = {
  ruta: Record<string, unknown>
  onView: () => void
  onEdit?: () => void
  onDelete?: () => void
}

const isVideoMedia = (src: string) => /\.(mp4|webm|mov|ogg)$/i.test(src)

/**
 * Tarjeta de ruta turística para la vista de tarjetas del admin.
 * Replica la estructura de la tarjeta de la web pública
 * (web/components/route-card.tsx) con el design system del panel:
 * portada 16:10 con insignia de tipo de experiencia, nombre, comunidad,
 * descripción y métricas (duración/distancia/dificultad) + acciones.
 */
export function RouteCard({ ruta, onView, onEdit, onDelete }: RouteCardProps) {
  const [media, setMedia] = useState<string[]>([])

  const idRuta = String(ruta.id_ruta ?? '')

  useEffect(() => {
    if (!idRuta) return
    let cancelled = false
    readJson<Array<{ media_dir?: string }>>(`/api/rutas/${idRuta}/media`)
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
  }, [idRuta])

  const nombre = String(ruta.nombre ?? '').trim() || 'Sin nombre'
  const comunidad = String(ruta.comunidad ?? '').trim()
  const descripcion = String(ruta.descripcion ?? '').trim()
  const tipo = String(ruta.tipo_experiencia ?? '').trim()
  const duracion = String(ruta.duracion ?? '').trim()
  const distancia = String(ruta.distancia ?? '').trim()
  const dificultad = String(ruta.dificultad ?? '').trim()
  const visible = Boolean(ruta.visibilidad)

  // La portada del registro tiene prioridad; si no, el primer recurso subido.
  const portada = String(ruta.portada_dir ?? '').trim()
  const coverSrc = portada || media[0] || ''
  const cover = coverSrc ? resolveAssetPath(coverSrc) : ''

  return (
    <article className="post-card route-card">
      <div className="card-cover">
        {cover ? (
          isVideoMedia(coverSrc) ? (
            <video src={cover} muted preload="metadata" />
          ) : (
            <img src={cover} alt={nombre} loading="lazy" />
          )
        ) : (
          <span className="card-cover-placeholder" aria-hidden="true">
            <RouteIcon size={24} />
          </span>
        )}
        {tipo ? <span className="card-badge">{tipo}</span> : null}
        <span className={`card-badge card-status${visible ? '' : ' is-hidden'}`}>
          {visible ? 'Visible' : 'Oculto'}
        </span>
      </div>

      <div className="post-card-body">
        <h3 className="card-title">{nombre}</h3>
        {comunidad ? (
          <p className="card-sub">
            <MapPin size={12} /> {comunidad}
          </p>
        ) : null}
        {descripcion ? <p className="post-card-text route-desc">{descripcion}</p> : null}

        {duracion || distancia || dificultad ? (
          <div className="route-meta">
            {duracion ? (
              <span>
                <Clock size={13} /> {duracion}
              </span>
            ) : null}
            {distancia ? (
              <span>
                <RouteIcon size={13} /> {distancia}
              </span>
            ) : null}
            {dificultad ? (
              <span>
                <Gauge size={13} /> {dificultad}
              </span>
            ) : null}
          </div>
        ) : null}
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
