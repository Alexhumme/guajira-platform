import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthScreen } from './components/AuthScreen'
import { EntityModal } from './components/EntityModal'
import { EntityTable } from './components/EntityTable'
import { MonitoringView } from './components/MonitoringView'
import { MemberDetail } from './components/MemberDetail'
import { AdminProfile } from './components/AdminProfile'
import { AssociationDetail } from './components/AssociationDetail'
import { HeaderPanel } from './components/HeaderPanel'
import { ListToolbar, type ViewMode } from './components/ListToolbar'
import { Pagination } from './components/Pagination'
import { PostCard } from './components/PostCard'
import { PostPreviewModal } from './components/PostPreviewModal'
import { ProductCard } from './components/ProductCard'
import { ProductDetail } from './components/ProductDetail'
import { RouteCard } from './components/RouteCard'
import { Sidebar } from './components/Sidebar'
import { createRecord, deleteRecord, readJson, resolveApiPath, updateRecord } from './lib/api'
import { useAuthState, useSectionData } from './lib/hooks'
import { downloadTextFile, toCsv } from './lib/csv'
import { downloadImportTemplate, readSpreadsheetRows } from './lib/spreadsheet'
import { formatValue } from './lib/utils'
import { sections, comunidadesSection } from './lib/sections'
import type { FormField, SectionDefinition, SectionKey } from './types'

/** Una fila se considera visible salvo que `visibilidad` sea 0/false. */
function isRowVisible(row: Record<string, unknown>): boolean {
  const value = row.visibilidad
  if (value === null || value === undefined || value === '') return true
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value > 0
  const normalized = String(value).trim().toLowerCase()
  return !['0', 'false', 'no', 'oculto', 'no visible'].includes(normalized)
}

/** Puntaje de madurez de una fila (si existe). */
function rowScore(row: Record<string, unknown>): number {
  const raw = row.maturity_score ?? row.score ?? NaN
  const value = Number(raw)
  return Number.isFinite(value) ? value : NaN
}

function rowName(row: Record<string, unknown>): string {
  return String(row.nombre ?? row.nombres ?? row.name ?? row.title ?? '').toLowerCase()
}

function isProductVisible(product: Record<string, unknown>): boolean {
  const value = product.visibilidad
  if (value === true || value === 1) return true
  if (value === false || value === 0 || value === null || value === undefined || value === '') return false
  return ['1', 'true', 'yes', 'si', 'sí', 'on', 'visible'].includes(String(value).trim().toLowerCase())
}

const NON_SORTABLE = new Set(['id', 'avatar_dir', 'media_dir', 'logo_dir', 'portada_dir'])
const NON_FILTERABLE = new Set(['id', 'avatar_dir', 'descripcion', 'media_dir', 'logo_dir', 'portada_dir'])

/** Compara valores: números numéricos, fechas, strings; vacíos al final. */
function compareValues(a: unknown, b: unknown): number {
  const aEmpty = a === null || a === undefined || a === ''
  const bEmpty = b === null || b === undefined || b === ''
  if (aEmpty && bEmpty) return 0
  if (aEmpty) return 1
  if (bEmpty) return -1

  const aNum = Number(a)
  const bNum = Number(b)
  if (!Number.isNaN(aNum) && !Number.isNaN(bNum) && String(a).trim() !== '' && String(b).trim() !== '') return aNum - bNum

  const aStr = String(a)
  const bStr = String(b)
  const aDate = Date.parse(aStr)
  const bDate = Date.parse(bStr)
  if (!Number.isNaN(aDate) && !Number.isNaN(bDate) && /\d/.test(aStr) && /\d/.test(bStr)) return aDate - bDate

  return aStr.toLowerCase().localeCompare(bStr.toLowerCase())
}

/** Ordena por `name_asc`, `${key}:asc`, `${key}:desc`. */
function applySort(a: Record<string, unknown>, b: Record<string, unknown>, sort: string): number {
  if (!sort || sort === 'name_asc') return rowName(a).localeCompare(rowName(b))
  const [key, dir = 'asc'] = sort.split(':')
  if (!key || NON_SORTABLE.has(key)) return rowName(a).localeCompare(rowName(b))
  const cmp = compareValues(a[key], b[key])
  return dir === 'desc' ? -cmp : cmp
}

/** Una columna es filtrable si tiene ≥2 valores distintos y no son únicos por fila. */
function isFilterableColumn(key: string, rows: Record<string, unknown>[]): boolean {
  if (!key || key === 'id' || key.startsWith('id_') || NON_FILTERABLE.has(key)) return false
  const values = new Set<string>()
  let withValue = 0
  for (const row of rows) {
    const value = String(row[key] ?? '').trim().toLowerCase()
    if (value) { values.add(value); withValue += 1 }
  }
  if (values.size < 2) return false
  return values.size < withValue || values.size < rows.length
}

type ModalState = {
  open: boolean
  mode: 'create' | 'edit'
  section?: SectionDefinition
  initialValues?: Record<string, unknown>
  /** Lista de campos para formularios minimos (criterios de monitoreo, etc.). */
  fields?: FormField[]
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionKey>('monitoring')
  const [authState, setAuthState] = useAuthState()
  const currentSection = sections.find((section) => section.key === activeSection) ?? sections[0]
  const isAuthenticated = authState === 'authenticated'
  const canMutate = isAuthenticated && currentSection.canMutate !== false
  const visibleSections = isAuthenticated ? sections : sections.filter((section) => section.key !== 'admins')
  const visibleSectionsByCategory = {
    gestion: visibleSections.filter((section) => section.category === 'gestion'),
    contenido: visibleSections.filter((section) => section.category === 'contenido'),
    territorio: visibleSections.filter((section) => section.category === 'territorio'),
    sistema: visibleSections.filter((section) => section.category === 'sistema'),
  }
  const { rowsBySection, setRowsBySection, loading, error: sectionError } = useSectionData(currentSection.endpoint, activeSection, authState)
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')
  const [statusFilter, setStatusFilter] = useState<'all' | 'visible' | 'hidden'>('all')
  const [filterField, setFilterField] = useState('all')
  const [filterValue, setFilterValue] = useState('all')
  const [priceMax, setPriceMax] = useState<number | null>(null)
  const [sort, setSort] = useState('name_asc')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [authUser, setAuthUser] = useState<{ username?: string; id_admin?: number } | null>(null)
  const [showLogin, setShowLogin] = useState(false)
  const [modalState, setModalState] = useState<ModalState>({ open: false, mode: 'create' })
  const [submitting, setSubmitting] = useState(false)
  const [previewPost, setPreviewPost] = useState<Record<string, unknown> | null>(null)
  const [previewMedia, setPreviewMedia] = useState<string[]>([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [page, setPage] = useState(1)
  const pageSize = 8
  // Vistas de detalle escalables (comunidad / miembro)
  const [communityDetailId, setCommunityDetailId] = useState<string | null>(null)
  const [memberDetail, setMemberDetail] = useState<Record<string, unknown> | null>(null)
  const [adminProfile, setAdminProfile] = useState<Record<string, unknown> | null>(null)
  const [associationDetailId, setAssociationDetailId] = useState<string | null>(null)
  // Clave de recarga de vistas de detalle: se incrementa tras cualquier cambio para forzar re-fetch.
  const [detailReloadKey, setDetailReloadKey] = useState(0)
  const bumpDetailReload = () => setDetailReloadKey((key) => key + 1)

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')

    try {
      const response = await fetch(resolveApiPath('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        const errorMessage = data.message || 'No se pudo iniciar sesión.'
        setLoginError(errorMessage)
        return
      }

      const data = await response.json()
      setPassword('')
      setAuthState('authenticated')
      setShowLogin(false)
      setAuthUser({ username: data.username ?? username, id_admin: data.id_admin })
    } catch {
      setLoginError('No se pudo conectar con el backend.')
    }
  }

  async function handleLogout() {
    try {
      await fetch(resolveApiPath('/api/auth/logout'), { method: 'POST', credentials: 'include' })
    } catch {
      // ignore cleanup errors
    } finally {
      setAuthState('guest')
      setShowLogin(false)
      setQuery('')
      setPassword('')
      setAuthUser(null)
      setAdminProfile(null)
      setCommunityDetailId(null)
      setMemberDetail(null)
      setAssociationDetailId(null)
      setModalState({ open: false, mode: 'create' })
      setRowsBySection((current) => ({ ...current, admins: [] }))
      setActiveSection((current) => current === 'admins' ? 'monitoring' : current)
    }
  }

  const filteredRows = useMemo(() => {
    const term = query.toLowerCase().trim()
    let data = (rowsBySection[activeSection] ?? []).slice()

    if (term) {
      data = data.filter((row) => {
        const searchableValues = Object.values(row).map((value) => String(value ?? '').toLowerCase())
        if (activeSection === 'productos') {
          searchableValues.push(
            String(row.descripcion ?? '').toLowerCase(),
            String(row.nombre ?? '').toLowerCase(),
            String(row.miembro ?? '').toLowerCase(),
            String(row.comunidad ?? '').toLowerCase(),
            String(row.tipo_producto ?? '').toLowerCase(),
          )
        }
        return searchableValues.some((value) => value.includes(term))
      })
    }

    if (statusFilter !== 'all') {
      data = data.filter((row) => (statusFilter === 'visible' ? isRowVisible(row) : !isRowVisible(row)))
    }

    // Filtrar por una columna de ESTA vista
    if (filterField !== 'all' && filterValue !== 'all') {
      data = data.filter((row) => String(row[filterField] ?? '').toLowerCase() === filterValue.toLowerCase())
    }

    if (activeSection === 'productos' && priceMax !== null) {
      data = data.filter((row) => (Number(row.precio) || 0) <= priceMax)
    }

    data.sort((a, b) => applySort(a, b, sort))

    return data
  }, [activeSection, query, rowsBySection, statusFilter, filterField, filterValue, priceMax, sort])

  // Filtros reiniciados al cambiar de sección
  useEffect(() => {
    setStatusFilter('all')
    setFilterField('all')
    setFilterValue('all')
    setPriceMax(null)
    setSort('name_asc')
  }, [activeSection])

  // Cerrar vistas de detalle al cambiar de sección
  useEffect(() => {
    setCommunityDetailId(null)
    setMemberDetail(null)
  }, [activeSection])

  const sectionRows = rowsBySection[currentSection.key] ?? []

  const hasVisibilityFilter = useMemo(() => {
    if (currentSection.columns.some((column) => column.key === 'visibilidad')) return true
    return sectionRows.some((row) => row.visibilidad !== undefined && row.visibilidad !== null)
  }, [currentSection.columns, sectionRows])

  // Campos por los que se puede filtrar: columnas de ESTA vista con pocos valores distintos.
  const filterableFields = useMemo(() => {
    const columns = currentSection.key === 'productos'
      ? [
          ...currentSection.columns,
          { key: 'comunidad', label: 'Comunidad' },
          { key: 'miembro', label: 'Miembro' },
        ]
      : currentSection.columns
    return columns
      .filter((column, index, list) => list.findIndex((candidate) => candidate.key === column.key) === index)
      .filter((column) => isFilterableColumn(column.key, sectionRows))
  }, [currentSection.columns, currentSection.key, sectionRows])

  // Valores disponibles para `filterField`.
  const filterValues = useMemo(() => {
    if (filterField === 'all') return []
    const set = new Set<string>()
    for (const row of sectionRows) {
      const value = String(row[filterField] ?? '').trim()
      if (value) set.add(value)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [sectionRows, filterField])

  const maxPrice = useMemo(() => {
    if (currentSection.key !== 'productos') return 0
    return Math.max(0, ...sectionRows.map((row) => Number(row.precio) || 0))
  }, [currentSection.key, sectionRows])

  const visibleCount = useMemo(() => sectionRows.filter(isRowVisible).length, [sectionRows])

  const statusCounts = useMemo(() => {
    const visible = sectionRows.filter(isRowVisible).length
    return { all: sectionRows.length, visible, hidden: sectionRows.length - visible }
  }, [sectionRows])

  const averageScore = useMemo(() => {
    const scores = sectionRows.map(rowScore).filter((value) => Number.isFinite(value))
    if (!scores.length) return null
    return scores.reduce((acc, value) => acc + value, 0) / scores.length
  }, [sectionRows])

  const effectivePageSize = currentSection.key === 'monitoring' ? Math.max(filteredRows.length, 1) : pageSize
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / effectivePageSize))
  const visibleRows = useMemo(() => {
    const startIndex = (page - 1) * effectivePageSize
    return filteredRows.slice(startIndex, startIndex + effectivePageSize)
  }, [filteredRows, page, effectivePageSize])

  useEffect(() => {
    setPage(1)
  }, [query, activeSection, statusFilter, filterField, filterValue, priceMax, sort])

  function openCreateModal() {
    openCreateModalFor(currentSection)
  }

  function openCreateModalFor(section: SectionDefinition, overrides?: { fields?: FormField[]; initialValues?: Record<string, unknown> }) {
    if (!isAuthenticated || section.canMutate === false) return
    setLoginError('')
    setModalState({
      open: true,
      mode: 'create',
      section,
      initialValues: overrides?.initialValues ?? {},
      fields: overrides?.fields,
    })
  }

  function openEditModal(row: Record<string, unknown>, section: SectionDefinition = currentSection, overrides?: { fields?: FormField[]; initialValues?: Record<string, unknown> }) {
    if (!isAuthenticated || section.canMutate === false) return
    setLoginError('')
    setModalState({
      open: true,
      mode: 'edit',
      section,
      initialValues: overrides?.initialValues ?? row,
      fields: overrides?.fields,
    })
  }

  async function commitNestedChanges(section: SectionDefinition, recordId: string, nestedChanges: Record<string, { items: Record<string, unknown>[]; removedIds: string[]; orderedIds?: string[] }>): Promise<string[]> {
    const failures: string[] = []
    if (!isAuthenticated || section.canMutate === false) return failures
    for (const [fieldKey, changes] of Object.entries(nestedChanges)) {
      const field = section.formFields.find((item) => item.key === fieldKey)
      if (!field || !field.nestedEndpoint || !field.nestedCollectionKey) continue

      const basePath = `${field.nestedEndpoint}/${recordId}/${field.nestedCollectionKey}`
      for (const mediaId of changes.removedIds) {
        try {
          await deleteRecord(`${basePath}/${mediaId}`)
        } catch (error) {
          console.error('Error eliminando elemento anidado:', fieldKey, mediaId, error)
          failures.push(`${field.label}: no se pudo eliminar un recurso existente`)
        }
      }

      const createdIds = new Map<string, string>()
      for (const item of changes.items) {
        if (!item.isNew) continue
        try {
          const localId = String(item.id ?? item.media_dir ?? '')
          const created = await createRecord<Record<string, unknown>>(basePath, item)
          const createdId = created[field.nestedListKey ?? 'id']
            ?? created.id
            ?? created.id_producto_media
            ?? created[`id_${field.nestedCollectionKey.replace(/s$/, '')}`]
          if (localId && createdId !== undefined && createdId !== null) createdIds.set(localId, String(createdId))
        } catch (error) {
          console.error('Error guardando elemento anidado:', fieldKey, item, error)
          const detail = error instanceof Error ? error.message : 'error desconocido'
          failures.push(`${field.label}: ${detail}`)
        }
      }

      if (section.key === 'productos' && fieldKey === 'recursos' && changes.orderedIds?.length) {
        try {
          const knownIds = new Map<string, string>()
          for (const item of changes.items) {
            const localId = String(item.id ?? item.media_dir ?? '')
            if (localId) knownIds.set(localId, localId)
          }
          for (const [localId, createdId] of createdIds) knownIds.set(localId, createdId)
          const orderedRemoteIds = changes.orderedIds
            .map((localId) => createdIds.get(localId) ?? knownIds.get(localId) ?? localId)
            .filter((id, index, list) => Boolean(id) && !id.startsWith('new-') && list.indexOf(id) === index)
          if (orderedRemoteIds.length) await updateRecord(`${basePath}/order`, { ids: orderedRemoteIds })
        } catch (error) {
          console.error('Error ordenando recursos / portada:', fieldKey, error)
          const detail = error instanceof Error ? error.message : 'error desconocido'
          failures.push(`${field.label}: no se pudo guardar la portada / orden (${detail})`)
        }
      }
    }
    return failures
  }

  async function handleSubmit(payload: Record<string, unknown>, nestedChanges: Record<string, { items: Record<string, unknown>[]; removedIds: string[]; orderedIds?: string[] }> = {}) {
    if (!isAuthenticated || !modalState.section || modalState.section.canMutate === false) return

    setSubmitting(true)
    setLoginError('')
    try {
      const section = modalState.section
      const editId = modalState.mode === 'edit'
        ? String(payload[section.entityIdKey] ?? modalState.initialValues?.[section.entityIdKey] ?? '')
        : ''
      const endpoint = `${section.endpoint}/${editId}`.replace(/\/$/, '')
      const request = modalState.mode === 'edit'
        ? updateRecord<Record<string, unknown>>(endpoint, payload)
        : createRecord<Record<string, unknown>>(section.endpoint, payload)

      const saved = await request
      const recordId = String(saved[section.entityIdKey] ?? payload[section.entityIdKey] ?? editId)

      let nestedFailures: string[] = []
      if (recordId && Object.keys(nestedChanges).length) {
        nestedFailures = await commitNestedChanges(section, recordId, nestedChanges)
      }

      const updatedRows = await readJson<Record<string, unknown>[]>(section.endpoint)
      setRowsBySection((current) => ({
        ...current,
        [section.key]: Array.isArray(updatedRows) ? updatedRows : [],
      }))

      // Si se edita una comunidad (mini formularios de criterios), refrescar monitoreo
      if (section.key === 'comunidades') {
        const monitoringRows = await readJson<Record<string, unknown>[]>('/api/monitoring/comunidades').catch(() => [] as Record<string, unknown>[])
        setRowsBySection((current) => ({
          ...current,
          monitoring: Array.isArray(monitoringRows) ? monitoringRows : [],
        }))
      }

      setModalState({ open: false, mode: 'create' })

      // Reflejar el cambio en todas las vistas de detalle + listas.
      bumpDetailReload()
      refreshMemberDetail()

      if (nestedFailures.length) {
        setLoginError(`Registro guardado, pero hubo problemas al subir recursos: ${nestedFailures.join(' | ')}`)
      }
    } catch (error) {
      console.error(error)
      setLoginError(error instanceof Error ? error.message : 'No se pudo guardar el registro')
    } finally {
      setSubmitting(false)
    }
  }

  /** `Suspender` / activar administrador (PUT /api/admins/:id). */
  /** Publicar / ocultar asociación (PUT /api/asociaciones/:id visibilidad). */
  async function handleToggleAssociationVisibility(association: Record<string, unknown>, visible: boolean) {
    if (!isAuthenticated) return
    const id = association.id_asociacion
    if (id === undefined || id === null || id === '') return
    const asociacionesSection = sections.find((item) => item.key === 'asociaciones')
    try {
      await updateRecord(`/api/asociaciones/${id}`, {
        nombre: association.nombre ?? '',
        acronimo: association.acronimo ?? null,
        telefono: association.telefono ?? null,
        correo: association.correo ?? null,
        logo_dir: association.logo_dir ?? null,
        descripcion: association.descripcion ?? null,
        nombre_representante_sena: association.nombre_representante_sena ?? null,
        telefono_representante_sena: association.telefono_representante_sena ?? null,
        correo_representante_sena: association.correo_representante_sena ?? null,
        visibilidad: visible ? 1 : 0,
      })
      const list = await readJson<Record<string, unknown>[]>(asociacionesSection?.endpoint ?? '/api/asociaciones')
      setRowsBySection((current) => ({ ...current, asociaciones: Array.isArray(list) ? list : [] }))
      bumpDetailReload()
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo cambiar la visibilidad')
    }
  }

  async function handleToggleAdminActive(admin: Record<string, unknown>, active: boolean) {
    if (!isAuthenticated) return
    const id = admin.id_admin
    if (id === undefined || id === null || id === '') return
    const adminsSection = sections.find((item) => item.key === 'admins')
    try {
      await updateRecord(`/api/admins/${id}`, {
        username: admin.username ?? '',
        nombres: admin.nombres ?? null,
        apellidos: admin.apellidos ?? null,
        correo: admin.correo ?? null,
        telefono: admin.telefono ?? null,
        active,
      })
      const list = await readJson<Record<string, unknown>[]>(adminsSection?.endpoint ?? '/api/admins')
      setRowsBySection((current) => ({ ...current, admins: Array.isArray(list) ? list : [] }))
      setAdminProfile((current) => (current ? { ...current, active } : current))
      bumpDetailReload()
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo cambiar el estado')
    }
  }

  async function handleToggleProductVisibility(product: Record<string, unknown>, visible?: boolean) {
    if (!isAuthenticated) return
    const id = product.id_producto
    if (id === undefined || id === null || id === '') return
    const nextVisible = visible ?? !isProductVisible(product)

    try {
      await updateRecord(`/api/productos/${id}`, {
        id_miembro: product.id_miembro ?? null,
        id_tipo_producto: product.id_tipo_producto ?? null,
        nombre: product.nombre ?? '',
        precio: Number(product.precio ?? 0),
        descripcion: product.descripcion ?? null,
        visibilidad: nextVisible,
      })
      const list = await readJson<Record<string, unknown>[]>('/api/productos')
      setRowsBySection((current) => ({ ...current, productos: Array.isArray(list) ? list : [] }))
      setPreviewPost((current) => current ? { ...current, visibilidad: nextVisible ? 1 : 0 } : current)
      bumpDetailReload()
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : 'No se pudo cambiar la visibilidad del producto')
    }
  }

  async function handleDelete(row: Record<string, unknown>, section: SectionDefinition = currentSection) {
    if (!isAuthenticated || section.canMutate === false) return
    const id = row[section.entityIdKey]
    if (!id || !window.confirm('¿Deseas eliminar este registro?')) return

    try {
      await deleteRecord(`${section.endpoint}/${id}`)
      setRowsBySection((current) => ({
        ...current,
        [section.key]: (current[section.key] ?? []).filter((item) => String(item[section.entityIdKey]) !== String(id)),
      }))
      bumpDetailReload()
    } catch (error) {
      console.error(error)
      const message = error instanceof Error ? error.message : 'No se pudo eliminar el registro'
      setLoginError(message)
    }
  }

  /** Re-sincroniza el miembro abierto en la vista detalle con los datos del backend. */
  async function refreshMemberDetail() {
    if (!memberDetail) return
    const id = memberDetail.id_miembro
    if (id === undefined || id === null || id === '') return
    const miembros = sections.find((item) => item.key === 'miembros')
    const list = await readJson<Record<string, unknown>[]>(miembros?.endpoint ?? '/api/miembros').catch(() => [] as Record<string, unknown>[])
    const fresh = list.find((item) => String(item.id_miembro ?? item.id ?? '') === String(id))
    if (fresh) setMemberDetail(fresh)
  }

  async function handleViewRecord(row: Record<string, unknown>, section: SectionDefinition = currentSection) {
    const id = String(row[section.entityIdKey] ?? '')
    if (!id) return

    setPreviewLoading(true)
    try {
      const data = await readJson<Array<{ media_dir?: string }>>(
        `${section.endpoint}/${id}/media`
      )
      let items = Array.isArray(data)
        ? data.map((item) => String(item.media_dir ?? '')).filter(Boolean)
        : []
      // La portada (rutas) también cuenta como recurso visible
      const portada = String(row.portada_dir ?? '').trim()
      if (portada && !items.includes(portada)) items = [portada, ...items]
      setPreviewMedia(items)
      setPreviewPost(row)
    } catch (error) {
      console.error('Error cargando la preview del registro:', error)
      setPreviewMedia([])
      setPreviewPost(row)
    } finally {
      setPreviewLoading(false)
    }
  }

  /** Exporta las filas filtradas de la sección activa a un CSV con TODOS los campos del registro. */
  function handleExport() {
    const sourceRows = filteredRows
    // Orden legible: campos del formulario primero, luego cualquier columna extra del registro.
    const keys: string[] = []
    const seen = new Set<string>()
    const orderedKeys = [
      ...currentSection.formFields.map((field) => field.key),
      ...Object.keys(sourceRows[0] ?? {}),
    ]
    for (const key of orderedKeys) {
      if (seen.has(key)) continue
      seen.add(key)
      keys.push(key)
    }

    const csvRows = sourceRows.map((row) => {
      const fullRow: Record<string, unknown> = {}
      for (const key of keys) fullRow[key] = row[key]
      return fullRow
    })

    const columns = keys.map((key) => ({
      key,
      label: key
        .split('_')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' '),
    }))

    const csv = toCsv(columns, csvRows)
    downloadTextFile(`${currentSection.key}-export.csv`, csv)
  }

  /** Arma el payload para crear un registro a partir de una fila importada. */
  function buildImportPayload(row: Record<string, unknown>): Record<string, unknown> {
    const payload: Record<string, unknown> = {}
    for (const field of currentSection.formFields) {
      if (field.type === 'media' || field.type === 'subcrud') continue
      const raw = row[field.key]
      if (raw === null || raw === undefined || raw === '') continue

      if (field.type === 'checkbox') {
        payload[field.key] = ['true', '1', 'yes', 'si', 'si'].includes(String(raw).trim().toLowerCase())
      } else if (field.type === 'number') {
        const numeric = Number(raw)
        if (Number.isFinite(numeric)) payload[field.key] = numeric
        else payload[field.key] = raw
      } else if (field.key.endsWith('_id')) {
        const numericId = Number(raw)
        payload[field.key] = Number.isFinite(numericId) ? numericId : raw
      } else {
        payload[field.key] = String(raw)
      }
    }
    return payload
  }

  /** Importa filas desde un archivo Excel (.xlsx/.xls) o CSV a los registros de la sección. */
  async function handleImportFile(file: File) {
    if (!isAuthenticated || currentSection.canMutate === false) return
    setSubmitting(true)
    setLoginError('')
    try {
      const importedRows = await readSpreadsheetRows(file)
      const failures: string[] = []
      let created = 0

      for (const row of importedRows) {
        const payload = buildImportPayload(row)
        if (!Object.keys(payload).length) {
          failures.push('Fila sin columnas reconocidas, se omitió')
          continue
        }

        // Detección de duplicados por campo único configurado para la sección (ej: cédula)
        const duplicateField = currentSection.duplicateField
        const existingRowsList = rowsBySection[currentSection.key] ?? filteredRows
        const duplicateValue = duplicateField ? payload[duplicateField] : undefined
        const isDuplicate =
          Boolean(duplicateField) &&
          duplicateValue !== undefined &&
          existingRowsList.some((item) => String(item[duplicateField] ?? '') === String(duplicateValue))

        if (isDuplicate) {
          const fieldLabel = currentSection.formFields.find((field) => field.key === duplicateField)?.label ?? duplicateField
          failures.push(`La ${fieldLabel} ${duplicateValue} ya existe en la base de datos, por favor.`)
          continue
        }

        try {
          await createRecord<Record<string, unknown>>(currentSection.endpoint, payload)
          created += 1
        } catch (error) {
          const detail = error instanceof Error ? error.message : 'error desconocido'
          failures.push(`${String(row.id_post ?? row.nombre ?? row.id ?? 'fila')} (${detail})`)
        }
      }

      const updatedRows = await readJson<Record<string, unknown>[]>(currentSection.endpoint)
      setRowsBySection((current) => ({
        ...current,
        [currentSection.key]: Array.isArray(updatedRows) ? updatedRows : [],
      }))

      setLoginError(
        failures.length
          ? `Se importaron ${created} registros. No se pudieron guardar: ${failures.join(' | ')}`
          : `Se importaron ${created} registros correctamente.`
      )
    } catch (error) {
      console.error('Error importando archivo:', error)
      setLoginError(error instanceof Error ? error.message : 'No se pudo leer el archivo importado')
    } finally {
      setSubmitting(false)
    }
  }

  /** Genera y descarga la plantilla Excel con las columnas para importar. */
  async function handleDownloadTemplate() {
    if (!isAuthenticated || currentSection.canMutate === false) return
    await downloadImportTemplate(currentSection)
  }

  /** Contexto de la comunidad objetivo cuando se ejecuta un criterio de monitoreo. */
  function handleCriterionAction(key: string, context?: { comunidadId?: string; comunidadNombre?: string; row?: Record<string, unknown> }) {
    if (!isAuthenticated) return
    const comunidadId = context?.comunidadId
    const comunidadRow = context?.row ?? (rowsBySection.monitoring ?? []).find((row) => String(row.id_comunidad ?? '') === String(comunidadId)) ?? {}
    const comunidad = comunidadesSection
    const miembrosSection = sections.find((item) => item.key === 'miembros') ?? comunidad
    const postsSection = sections.find((item) => item.key === 'posts') ?? comunidad
    const productosSection = sections.find((item) => item.key === 'productos') ?? comunidad
    const rutasSection = sections.find((item) => item.key === 'rutas') ?? comunidad

    const initialComunidad: Record<string, unknown> = {
      id_comunidad: comunidadRow.id_comunidad,
      nombre: comunidadRow.nombre,
      logo_dir: comunidadRow.logo_dir,
      portada_dir: comunidadRow.portada_dir,
      descripcion: comunidadRow.descripcion,
      direccion: comunidadRow.direccion,
      numero_contacto: comunidadRow.numero_contacto,
      visibilidad: comunidadRow.visibilidad,
    }

    /** Abre un mini formulario de edicion de la comunidad con un unico campo. */
    function openCommunityField(field: FormField, fieldValueKey: string, fieldValue: unknown) {
      openEditModal({ ...initialComunidad, [fieldValueKey]: fieldValue }, comunidad, { fields: [field] })
    }

    // Criterios que validan datos de la propia comunidad -> mini formulario de edicion (un solo campo).
    if (key === 'logo') {
      // El logo se gestiona como un recurso (subir archivo / URL / recurso existente) guardado en `logo_dir`.
      openCommunityField(
        { key: 'logo_dir', label: 'Logo de comunidad', type: 'media', uploadEndpoint: '/api/comunidades/upload', allowUrl: true, allowExisting: true, existingSource: '/api/comunidades/uploads' },
        'logo_dir',
        comunidadRow.logo_dir
      )
      return
    }
    if (key === 'descripcion') {
      openCommunityField({ key: 'descripcion', label: 'Descripción', type: 'textarea' }, 'descripcion', comunidadRow.descripcion)
      return
    }
    if (key === 'contacto') {
      openCommunityField({ key: 'numero_contacto', label: 'Número de contacto', type: 'text' }, 'numero_contacto', comunidadRow.numero_contacto)
      return
    }
    if (key === 'fotos') {
      const mediaField = comunidad.formFields.find((field) => field.key === 'media')
      if (mediaField) openCommunityField(mediaField, 'media', undefined)
      return
    }
    if (key === 'redes_sociales') {
      const redesField = comunidad.formFields.find((field) => field.key === 'redes')
      if (redesField) openCommunityField(redesField, 'redes', undefined)
      return
    }

    // Criterios que requieren crear/asignar otra entidad -> formulario de creacion con comunidad fijada.
    if (key === 'lider_definido' || key === 'mas_de_10_miembros') {
      openCreateModalFor(miembrosSection, { initialValues: { id_comunidad: comunidadRow.id_comunidad } })
      return
    }
    if (key === 'hasta_3_posts') {
      openCreateModalFor(postsSection, { initialValues: { id_comunidad: comunidadRow.id_comunidad, id_miembro: '', descripcion: '' } })
      return
    }
    if (key === 'hasta_3_productos') {
      openCreateModalFor(productosSection, { initialValues: { id_comunidad: comunidadRow.id_comunidad, id_miembro: '', nombre: '', precio: '' } })
      return
    }
    if (key === 'hasta_1_ruta') {
      openCreateModalFor(rutasSection, { initialValues: { id_comunidad: comunidadRow.id_comunidad, nombre: '' } })
      return
    }
  }

  /** Abre la comunidad en la plataforma pública. */
  /** Abre la vista detalle de asociación. */
  function openAssociationDetail(id: string | number, _name?: string) {
    if (id === undefined || id === null || id === '') return
    setAssociationDetailId(String(id))
    setCommunityDetailId(null)
    setMemberDetail(null)
  }

  function handleViewMonitoringCommunity(row: Record<string, unknown>) {
    const nombre = String(row.nombre ?? '')
    const slug = nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    window.open(`https://comured.appsennovaguajira.com/comunidades/${slug}`, '_blank')
  }

  /** Renderiza la tarjeta correspondiente a la sección activa (vista de tarjetas). */
  function renderCard(row: Record<string, unknown>, index: number) {
    const key = String(row[currentSection.entityIdKey] ?? index)
    const handlers = {
      onView: () => handleViewRecord(row),
      onEdit: canMutate ? () => openEditModal(row) : undefined,
      onDelete: canMutate ? () => handleDelete(row) : undefined,
    }
    if (currentSection.key === 'productos') {
      return <ProductCard key={key} product={row} {...handlers} />
    }
    if (currentSection.key === 'rutas') {
      return <RouteCard key={key} ruta={row} {...handlers} />
    }
    return <PostCard key={key} post={row} {...handlers} />
  }

  if (authState === 'loading') {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div className="brand-box">
            <div className="brand-mark">C</div>
            <div className="brand-text">
              <p className="eyebrow">Panel administrativo</p>
              <h1>Verificando sesión…</h1>
            </div>
          </div>
          <p>Comprobando tu acceso al panel.</p>
        </div>
      </div>
    )
  }

  if (authState === 'guest' && showLogin) {
    return (
      <AuthScreen
        username={username}
        password={password}
        error={loginError}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
        onFillDemo={() => setLoginError('')}
        onBackToPublic={() => setShowLogin(false)}
      />
    )
  }

  return (
    <div className="app-shell">
      <Sidebar
        sections={visibleSections}
        sectionsByCategory={visibleSectionsByCategory}
        activeSection={activeSection}
        onSelect={(key) => { setActiveSection(key); setAdminProfile(null); setCommunityDetailId(null); setMemberDetail(null); setAssociationDetailId(null) }}
        onLogout={handleLogout}
        onLogin={() => setShowLogin(true)}
        isAuthenticated={isAuthenticated}
        user={authUser}
        recordsCount={sectionRows.length}
        onViewProfile={isAuthenticated ? () => { setAdminProfile({ id_admin: authUser?.id_admin, username: authUser?.username }); setCommunityDetailId(null); setMemberDetail(null) } : undefined}
      />

      <main className="main-panel">
        <HeaderPanel
          section={currentSection}
          recordsCount={sectionRows.length}
          user={authUser}
          visibleCount={visibleCount}
          averageScore={averageScore}
          maxScore={10}
        />

        <section className="panel-card toolbar-card fade-in">
          <ListToolbar
            title={currentSection.label}
            subtitle={canMutate ? 'Datos en vivo desde las rutas del backend.' : 'Vista pública · Solo lectura'}
            query={query}
            onQueryChange={setQuery}
            onAdd={
              canMutate
                ? () => openCreateModalFor(currentSection.key === 'monitoring' ? comunidadesSection : currentSection)
                : undefined
            }
            canAdd={canMutate}
            showViewToggle={Boolean(currentSection.supportsCardView)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onExport={handleExport}
            onImportFile={canMutate ? handleImportFile : undefined}
            onDownloadTemplate={canMutate ? handleDownloadTemplate : undefined}
            showFilters
            columns={currentSection.columns}
            sectionKey={currentSection.key}
            hasVisibilityFilter={hasVisibilityFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            statusCounts={statusCounts}
            filterableFields={filterableFields}
            filterField={filterField}
            onFilterFieldChange={(value) => { setFilterField(value); setFilterValue('all') }}
            filterValues={filterValues}
            filterValue={filterValue}
            onFilterValueChange={setFilterValue}
            priceMax={priceMax}
            maxPrice={maxPrice}
            onPriceMaxChange={setPriceMax}
            sort={sort}
            onSortChange={setSort}
          />
        </section>

        {loginError ? <p className="auth-error">{loginError}</p> : null}

        {sectionError ? <p className="auth-error">No se pudo conectar con el backend: {sectionError}</p> : null}

        <div className="panel-content">
          {associationDetailId ? (
            <AssociationDetail
              association={{ id_asociacion: associationDetailId }}
              onBack={() => setAssociationDetailId(null)}
              onClose={() => setAssociationDetailId(null)}
              onEdit={canMutate ? (association) => { setAssociationDetailId(null); openEditModal(association, sections.find((item) => item.key === 'asociaciones') ?? currentSection) } : undefined}
              onDelete={canMutate ? (association) => { void handleDelete(association, sections.find((item) => item.key === 'asociaciones') ?? currentSection); setAssociationDetailId(null) } : undefined}
              onToggleVisibility={canMutate ? (association, visible) => { void handleToggleAssociationVisibility(association, visible) } : undefined}
              onCommunityClick={(communityId) => { setAssociationDetailId(null); setActiveSection('monitoring'); setCommunityDetailId(String(communityId)) }}
              onMemberClick={(memberId) => {
                setAssociationDetailId(null); setActiveSection('miembros')
                void readJson<Record<string, unknown>[]>('/api/miembros').then((list) => {
                  const found = Array.isArray(list) ? list.find((m) => String(m.id_miembro ?? m.id ?? '') === String(memberId)) : undefined
                  setMemberDetail(found ?? { id_miembro: memberId })
                }).catch(() => setMemberDetail({ id_miembro: memberId }))
              }}
            />
          ) : adminProfile ? (
            <AdminProfile
              admin={adminProfile}
              onBack={() => setAdminProfile(null)}
              onClose={() => setAdminProfile(null)}
              onEdit={canMutate ? (admin) => openEditModal(admin, sections.find((item) => item.key === 'admins') ?? currentSection) : undefined}
              onDelete={canMutate ? (admin) => { void handleDelete(admin, sections.find((item) => item.key === 'admins') ?? currentSection); setAdminProfile(null) } : undefined}
              onResetPassword={canMutate ? (admin) => openEditModal(admin, sections.find((item) => item.key === 'admins') ?? currentSection) : undefined}
              onToggleActive={canMutate ? (admin, active) => { void handleToggleAdminActive(admin, active) } : undefined}
              adminsTotal={(rowsBySection.admins ?? []).filter((a) => Boolean(a.active === true || a.active === 1 || String(a.active) === '1')).length}
              onOpenDirectory={() => setAdminProfile(null)}
            />
          ) : communityDetailId ? (
            <MonitoringView
              rows={sectionRows}
              emptyMessage={currentSection.emptyMessage ?? 'Sin datos.'}
              initialSelectedId={communityDetailId}
              detailOnly
              onClose={() => setCommunityDetailId(null)}
              onView={handleViewMonitoringCommunity}
              onEdit={canMutate ? (row) => openEditModal(row, comunidadesSection) : undefined}
              onDelete={canMutate ? (row) => handleDelete(row, comunidadesSection) : undefined}
              onCriterion={canMutate ? handleCriterionAction : undefined}
              onViewMember={(row) => setMemberDetail(row)}
              onAssociationClick={openAssociationDetail}
              refreshKey={detailReloadKey}
            />
          ) : memberDetail ? (
            <MemberDetail
              member={memberDetail as Record<string, unknown> & { id_miembro: string | number }}
              onClose={() => setMemberDetail(null)}
              onBack={() => setMemberDetail(null)}
              onEdit={canMutate ? (row) => openEditModal(row, sections.find((item) => item.key === 'miembros') ?? currentSection) : undefined}
              onDelete={canMutate ? (row) => { void handleDelete(row, sections.find((item) => item.key === 'miembros') ?? currentSection); setMemberDetail(null) } : undefined}
              onCommunityClick={(id) => setCommunityDetailId(String(id))}
              onContactCommunityClick={(id) => setCommunityDetailId(String(id))}
              onPostView={(row) => { void handleViewRecord(row, sections.find((item) => item.key === 'posts') ?? currentSection) }}
              onPostEdit={canMutate ? (row) => openEditModal(row, sections.find((item) => item.key === 'posts') ?? currentSection) : undefined}
              onPostDelete={canMutate ? (row) => void handleDelete(row, sections.find((item) => item.key === 'posts') ?? currentSection) : undefined}
              onAddPost={canMutate ? () => openCreateModalFor(sections.find((item) => item.key === 'posts') ?? currentSection, { initialValues: { id_miembro: memberDetail?.id_miembro, id_comunidad: memberDetail?.id_comunidad } }) : undefined}
              onProductView={(row) => { void handleViewRecord(row, sections.find((item) => item.key === 'productos') ?? currentSection) }}
              onProductEdit={canMutate ? (row) => openEditModal(row, sections.find((item) => item.key === 'productos') ?? currentSection) : undefined}
              onProductDelete={canMutate ? (row) => void handleDelete(row, sections.find((item) => item.key === 'productos') ?? currentSection) : undefined}
              onAddProduct={canMutate ? () => openCreateModalFor(sections.find((item) => item.key === 'productos') ?? currentSection, { initialValues: { id_miembro: memberDetail?.id_miembro, id_comunidad: memberDetail?.id_comunidad } }) : undefined}
              refreshKey={detailReloadKey}
              onAssociationClick={openAssociationDetail}
            />
          ) : loading ? (
            <div className="empty-state">
              <Loader2 className="spin" size={18} /> Cargando datos del panel…
            </div>
          ) : currentSection.key === 'monitoring' ? (
            viewMode === 'cards' ? (
              <MonitoringView
                rows={visibleRows}
                emptyMessage={currentSection.emptyMessage ?? 'Sin datos.'}
                onView={handleViewMonitoringCommunity}
                onEdit={canMutate ? (row) => openEditModal(row, comunidadesSection) : undefined}
                onDelete={canMutate ? (row) => handleDelete(row, comunidadesSection) : undefined}
                onCriterion={canMutate ? handleCriterionAction : undefined}
                onViewMember={(row) => setMemberDetail(row)}
                onAssociationClick={openAssociationDetail}
              />
            ) : (
              <>
                <EntityTable
                  rows={visibleRows}
                  columns={currentSection.columns}
                  entityIdKey={currentSection.entityIdKey}
                  currentSectionKey={currentSection.key}
                  onEdit={canMutate ? (row) => openEditModal(row, comunidadesSection) : undefined}
                  onDelete={canMutate ? (row) => handleDelete(row, comunidadesSection) : undefined}
                  onView={(row) => setCommunityDetailId(String(row.id_comunidad ?? ''))}
                  formatValue={formatValue}
                  resolveApiPath={resolveApiPath}
                />
                <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
              </>
            )
          ) : (
            <>
              {viewMode === 'cards' && currentSection.supportsCardView ? (
                visibleRows.length ? (
                  <div className="cards-grid">{visibleRows.map(renderCard)}</div>
                ) : (
                  <div className="empty-state">No hay registros para mostrar.</div>
                )
              ) : (
                <EntityTable
                  rows={visibleRows}
                  columns={currentSection.columns}
                  entityIdKey={currentSection.entityIdKey}
                  currentSectionKey={currentSection.key}
                  onEdit={canMutate ? openEditModal : undefined}
                  onDelete={canMutate ? handleDelete : undefined}
                  onView={
                    currentSection.key === 'comunidades'
                      ? (row) => setCommunityDetailId(String(row.id_comunidad ?? ''))
                      : currentSection.key === 'miembros'
                        ? (row) => setMemberDetail(row)
                        : currentSection.key === 'admins'
                          ? (row) => setAdminProfile(row)
                          : currentSection.key === 'asociaciones'
                            ? (row) => setAssociationDetailId(String(row.id_asociacion ?? ''))
                            : currentSection.supportsCardView ? handleViewRecord : undefined
                  }
                  formatValue={formatValue}
                  resolveApiPath={resolveApiPath}
                />
              )}
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </div>

        <EntityModal
          isOpen={modalState.open && canMutate}
          title={
            currentSection.key === 'productos'
              ? modalState.mode === 'edit' ? 'Editar producto' : 'Nuevo Producto'
              : modalState.mode === 'edit' ? 'Editar registro' : 'Crear registro'
          }
          fields={modalState.fields ?? modalState.section?.formFields ?? currentSection.formFields}
          fieldsOverride={modalState.fields}
          initialValues={modalState.initialValues ?? {}}
          onClose={() => setModalState({ open: false, mode: 'create' })}
          onSubmit={handleSubmit}
          isSubmitting={submitting}
          submitLabel={currentSection.key === 'productos' ? 'Guardar producto' : undefined}
        />
        {previewPost ? currentSection.key === 'productos' ? (
          <ProductDetail
            product={previewPost}
            media={previewMedia}
            loading={previewLoading}
            canMutate={canMutate}
            onClose={() => setPreviewPost(null)}
            onEdit={canMutate ? () => { setPreviewPost(null); openEditModal(previewPost, sections.find((item) => item.key === 'productos') ?? currentSection) } : undefined}
            onDelete={canMutate ? () => { void handleDelete(previewPost, sections.find((item) => item.key === 'productos') ?? currentSection); setPreviewPost(null) } : undefined}
            onToggleVisibility={canMutate ? () => { void handleToggleProductVisibility(previewPost) } : undefined}
          />
        ) : (
          <PostPreviewModal
            post={previewPost}
            media={previewMedia}
            loading={previewLoading}
            title={`Preview · ${currentSection.label}`}
            onClose={() => setPreviewPost(null)}
          />
        ) : null}
      </main>
    </div>
  )
}
