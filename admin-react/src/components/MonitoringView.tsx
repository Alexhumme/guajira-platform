import { useEffect, useState } from 'react'
import { Loader2, Check, X, Image as ImageIcon, FileText, ShoppingCart, Compass, Share2, Users, UserCircle2, MapPin } from 'lucide-react'
import { readJson, resolveApiPath } from '../lib/api'

type MaturityLevel = { label: string; color: string }

type MonitoringDetail = {
  profile: {
    id_comunidad: number | string
    nombre: string
    logo_dir?: string | null
    portada_dir?: string | null
    descripcion?: string | null
    numero_contacto?: string | null
    direccion?: string | null
    municipio?: string
    departamento?: string
    fecha_registro?: string
  }
  media?: { id_comunidad_media: string; media_dir: string }[]
  posts?: { id: string; descripcion: string; likes: number; fecha: string; miembro: string }[]
  productos?: { id: string; nombre: string; precio: number; descripcion?: string; miembro: string }[]
  rutas?: { id: string; nombre: string; descripcion?: string; duracion?: string; distancia?: string; dificultad?: string; tipo_experiencia?: string; portada?: string | null }[]
  redes?: { id: string; red_social: string; usuario?: string; link?: string }[]
  miembros?: { id: string | number; nombre: string; cedula?: string; contacto?: string; correo?: string; rol: string; estado?: string; es_lider: boolean }[]
  counts: Record<string, number>
  maturity: {
    score: number
    maxScore: number
    level: MaturityLevel
    indicators: { key: string; label: string; ok: boolean }[]
  }
}

// Vista personalizada de monitoreo: tabla sin acciones y panel lateral de detalle.
export function MonitoringView({ rows, emptyMessage }: { rows: Record<string, unknown>[]; emptyMessage: string }) {
  const [selectedId, setSelectedId] = useState<string | number | null>(null)
  const [detail, setDetail] = useState<MonitoringDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  useEffect(() => {
    if (selectedId === null) {
      setDetail(null)
      setDetailError(null)
      return
    }

    let isMounted = true
    setDetailLoading(true)
    setDetailError(null)

    readJson<MonitoringDetail>(`/api/monitoring/comunidades/${selectedId}`)
      .then((data) => { if (isMounted) setDetail(data) })
      .catch((err) => { if (isMounted) setDetailError(err instanceof Error ? err.message : 'No se pudo cargar el detalle') })
      .finally(() => { if (isMounted) setDetailLoading(false) })

    return () => { isMounted = false }
  }, [selectedId])

  return (
    <div className="monitoring-layout">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Comunidad</th>
              <th>Municipio</th>
              <th>Departamento</th>
              <th>Madurez</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? rows.map((row, index) => {
              const id = row.id_comunidad as string | number
              const level = row.maturity_level as MaturityLevel | undefined
              return (
                <tr
                  key={String(id ?? index)}
                  className={selectedId === id ? 'row-selected' : ''}
                  onClick={() => setSelectedId(id)}
                  style={{ cursor: 'pointer' }}
                >
                  <td>{String(row.nombre ?? '')}</td>
                  <td>{String(row.municipio ?? '')}</td>
                  <td>{String(row.departamento ?? '')}</td>
                  <td>
                    {level ? (
                      <span className="maturity-badge" style={{ background: level.color }}>
                        {String(row.maturity_score ?? 0)}/10 · {level.label}
                      </span>
                    ) : (
                      String(row.maturity_score ?? '')
                    )}
                  </td>
                </tr>
              )
            }) : (
              <tr>
                <td colSpan={4}>
                  <div className="empty-state">{emptyMessage}</div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedId !== null ? (
        <aside className="monitoring-detail">
          <button type="button" className="btn-close-detail" onClick={() => setSelectedId(null)}>× Cerrar</button>
          {detailLoading ? (
            <div className="empty-state"><Loader2 className="spin" size={18} /> Cargando detalle…</div>
          ) : detailError ? (
            <p className="auth-error">{detailError}</p>
          ) : detail ? (
            <>
              {/* Encabezado con portada */}
              {detail.profile.portada_dir ? (
                <img className="monitoring-portada" src={resolveApiPath(detail.profile.portada_dir)} alt={`Portada de ${detail.profile.nombre}`} />
              ) : null}

              <div className="monitoring-detail-header">
                {detail.profile.logo_dir ? (
                  <img className="monitoring-logo" src={resolveApiPath(detail.profile.logo_dir)} alt={`Logo de ${detail.profile.nombre}`} />
                ) : (
                  <div className="monitoring-logo-placeholder">{detail.profile.nombre.charAt(0).toUpperCase()}</div>
                )}
                <div>
                  <h3>{detail.profile.nombre}</h3>
                  <p className="muted">{detail.profile.municipio} · {detail.profile.departamento}</p>
                </div>
              </div>

              {detail.profile.descripcion ? (
                <p className="monitoring-description">{detail.profile.descripcion}</p>
              ) : null}

              <div className="monitoring-contact">
                {detail.profile.numero_contacto && (
                  <span className="contact-chip"><MapPin size={14} /> {detail.profile.numero_contacto}</span>
                )}
                {detail.profile.direccion && (
                  <span className="contact-chip"><MapPin size={14} style={{ marginRight: 6 }} /> {detail.profile.direccion}</span>
                )}
              </div>

              {/* Madurez */}
              <div className="monitoring-maturity">
                <p>
                  <strong>Madurez:</strong>{' '}
                  <span className="maturity-badge" style={{ background: detail.maturity.level.color }}>
                    {detail.maturity.score}/{detail.maturity.maxScore} · {detail.maturity.level.label}
                  </span>
                </p>
                <ul className="indicator-list">
                  {detail.maturity.indicators.map((item) => (
                    <li key={item.key} className={item.ok ? 'indicator-ok' : 'indicator-fail'}>
                      {item.ok ? <Check size={14} /> : <X size={14} />} {item.label}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Galería de fotos */}
              {detail.media && detail.media.length > 0 ? (
                <div className="monitoring-section">
                  <h4 className="section-title">Galería</h4>
                  <div className="monitoring-gallery">
                    {detail.media.map((item) => (
                      <img key={item.id_comunidad_media} src={resolveApiPath(item.media_dir)} alt={`Foto de ${detail.profile.nombre}`} />
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Contadores resumen */}
              <div className="monitoring-section">
                <h4 className="section-title">Resumen</h4>
                <div className="monitoring-counts">
                  <span className="count-chip"><Users size={14} /> {detail.counts.miembros ?? 0} miembros</span>
                  <span className="count-chip"><ImageIcon size={14} /> {detail.counts.fotos ?? 0} fotos</span>
                  <span className="count-chip"><Share2 size={14} /> {detail.counts.redes ?? 0} redes</span>
                  <span className="count-chip"><FileText size={14} /> {detail.counts.posts ?? 0} posts</span>
                  <span className="count-chip"><ShoppingCart size={14} /> {detail.counts.productos ?? 0} productos</span>
                  <span className="count-chip"><Compass size={14} /> {detail.counts.rutas ?? 0} rutas</span>
                </div>
              </div>

              {/* Posts destacados */}
              {detail.posts && detail.posts.length > 0 ? (
                <div className="monitoring-section">
                  <h4 className="section-title">Publicaciones recientes</h4>
                  <div className="preview-list">
                    {detail.posts.map((post) => (
                      <div key={post.id} className="preview-item">
                        <div className="preview-meta">
                          <div className="preview-title">{post.descripcion}</div>
                          <div className="preview-sub">
                            <span>{post.miembro}</span>
                            <span className="likes-chip">❤ {post.likes}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Productos destacados */}
              {detail.productos && detail.productos.length > 0 ? (
                <div className="monitoring-section">
                  <h4 className="section-title">Productos destacados</h4>
                  <div className="preview-list">
                    {detail.productos.map((p) => (
                      <div key={p.id} className="preview-item">
                        <div className="preview-meta">
                          <div className="preview-title">{p.nombre}</div>
                          <div className="preview-sub">
                            <span className="price-chip">${Number(p.precio).toLocaleString()}</span>
                            <span>{p.miembro}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Rutas destacadas */}
              {detail.rutas && detail.rutas.length > 0 ? (
                <div className="monitoring-section">
                  <h4 className="section-title">Rutas turísticas</h4>
                  <div className="preview-list">
                    {detail.rutas.map((r) => (
                      <div key={r.id} className="preview-item">
                        <div className="preview-meta">
                          <div className="preview-title">{r.nombre}</div>
                          <div className="preview-sub">
                            <span>{r.duracion}</span>
                            <span>{r.dificultad}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Redes sociales */}
              {detail.redes && detail.redes.length > 0 ? (
                <div className="monitoring-section">
                  <h4 className="section-title">Redes sociales</h4>
                  <div className="preview-list">
                    {detail.redes.map((red) => (
                      <div key={red.id} className="preview-item">
                        <div className="preview-meta">
                          <div className="preview-title">{red.red_social}</div>
                          <div className="preview-sub">{red.usuario ?? ''}</div>
                          {red.link ? (
                            <a href={red.link} target="_blank" rel="noopener noreferrer" className="preview-link">Ver enlace</a>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Miembros y liderazgo */}
              <div className="monitoring-section">
                <h4 className="section-title">Miembros y liderazgo</h4>
                <div className="monitoring-members">
                  <div className="member-stat">
                    <span className="stat-number">{detail.counts.miembros ?? 0}</span>
                    <span className="stat-label">miembros totales</span>
                  </div>
                </div>

                {detail.miembros && detail.miembros.length > 0 ? (
                  <div className="members-list">
                    <h5 className="section-subtitle">Miembros de la comunidad</h5>
                    <div className="preview-list">
                      {detail.miembros.map((m) => (
                        <div key={m.id} className="preview-item member-item">
                          <div className="preview-meta">
                            <div className="preview-title">{m.nombre}</div>
                            <div className="preview-sub">
                              {m.es_lider ? <span className="role-chip leader-chip">Líder</span> : <span className="role-chip">{m.rol}</span>}
                              {m.contacto && <span>{m.contacto}</span>}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </aside>
      ) : null}
    </div>
  )
}
