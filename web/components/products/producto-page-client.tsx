'use client'

import { notFound, useParams, usePathname } from 'next/navigation'
import { ProductDetail } from '@/components/products/product-detail'
import { useProductos } from '@/hooks/useProductos'
import { useComunidades } from '@/hooks/useComunidades'

export function ProductoPageClient() {
  const params = useParams<{ slug: string }>()
  const pathname = usePathname() ?? ''
  const { productos, isLoading } = useProductos()
  const { comunidades } = useComunidades()

  // Apache serves marketplace/index.html for /marketplace/<slug>. Next can keep
  // params.slug='index' from the generated placeholder, so read the real URL.
  const match = pathname.match(/\/marketplace\/([^/]+)\/?$/)
  const slugSegment = match?.[1]
  const paramSlug = Array.isArray(params.slug) ? params.slug[0] : params.slug
  const slug =
    (slugSegment ? decodeURIComponent(slugSegment) : undefined) ??
    paramSlug ??
    ''

  if (isLoading) {
    return <div className="mx-auto max-w-7xl px-4 py-20 text-center text-muted-foreground">Cargando…</div>
  }

  const producto = productos.find((p) => p.slug === slug)
  if (!producto) notFound()

  const comunidad = comunidades.find((item) => item.id === producto.comunidadId)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
      <ProductDetail producto={producto} comunidad={comunidad} />
    </div>
  )
}
