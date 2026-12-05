import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { AuthScreen } from './components/AuthScreen'
import { EntityModal } from './components/EntityModal'
import { EntityTable } from './components/EntityTable'
import { MonitoringView } from './components/MonitoringView'
import { HeaderPanel } from './components/HeaderPanel'
import { ListToolbar, type ViewMode } from './components/ListToolbar'
import { Pagination } from './components/Pagination'
import { PostCard } from './components/PostCard'
import { PostPreviewModal } from './components/PostPreviewModal'
import { ProductCard } from './components/ProductCard'
import { RouteCard } from './components/RouteCard'
import { Sidebar } from './components/Sidebar'
import { createRecord, deleteRecord, readJson, resolveApiPath, updateRecord } from './lib/api'
import { useAuthState, useSectionData } from './lib/hooks'
import { downloadTextFile, toCsv } from './lib/csv'
import { downloadImportTemplate, readSpreadsheetRows } from './lib/spreadsheet'
import { formatValue } from './lib/utils'
import { sections, sectionsByCategory } from './lib/sections'
import type { SectionDefinition, SectionKey } from './types'

type ModalState = {
  open: boolean
  mode: 'create' | 'edit'
  section?: SectionDefinition
  initialValues?: Record<string, unknown>
}

export default function App() {
  const [activeSection, setActiveSection] = useState<SectionKey>('monitoring')
  const [authState, setAuthState] = useAuthState()
  const currentSection = sections.find((section) => section.key === activeSection) ?? sections[0]
  const { rowsBySection, setRowsBySection, loading, error: sectionError } = useSectionData(currentSection.endpoint, activeSection, authState)
  const [query, setQuery] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('table')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [authUser, setAuthUser] = useState<{ username?: string; id_admin?: number } | null>(null)
  const [modalState, setModalState] = useState<ModalState>({ open: false, mode: 'create' })
  const [submitting, setSubmitting] = useState(false)
  const [previewPost, setPreviewPost] = useState<Record<string, unknown> | null>(null)
  const [previewMedia, setPreviewMedia] = useState<string[]>([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [page, setPage] = useState(1)
  const pageSize = 8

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
      setQuery('')
      setPassword('')
      setAuthUser(null)
    }
  }

  const filteredRows = useMemo(() => {
    const term = query.toLowerCase()
    const data = rowsBySection[activeSection] ?? []
    if (!term) return data

    return data.filter((row) => Object.values(row).some((value) => String(value).toLowerCase().includes(term)))
  }, [activeSection, query, rowsBySection])

  const effectivePageSize = currentSection.key === 'monitoring' ? Math.max(filteredRows.length, 1) : pageSize
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / effectivePageSize))
  const visibleRows = useMemo(() => {
    const startIndex = (page - 1) * effectivePageSize
    return filteredRows.slice(startIndex, startIndex + effectivePageSize)
  }, [filteredRows, page, effectivePageSize])

  useEffect(() => {
    setPage(1)
  }, [query, activeSection])

  function openCreateModal() {
    openCreateModalFor(currentSection)
  }

  function openCreateModalFor(section: SectionDefinition) {
    setLoginError('')
    setModalState({ open: true, mode: 'create', section })
  }

  function openEditModal(row: Record<string, unknown>, section: SectionDefinition = currentSection) {
    setLoginError('')
    setModalState({ open: true, mode: 'edit', section, initialValues: row })
  }

  async function commitNestedChanges(section: SectionDefinition, recordId: string, nestedChanges: Record<string, { items: Record<string, unknown>[]; removedIds: string[] }>): Promise<string[]> {
    const failures: string[] = []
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

      for (const item of changes.items) {
        if (!item.isNew) continue
        try {
          await createRecord(basePath, item)
        } catch (error) {
          console.error('Error guardando elemento anidado:', fieldKey, item, error)
          const detail = error instanceof Error ? error.message : 'error desconocido'
          failures.push(`${field.label}: ${detail}`)
        }
      }
    }
    return failures
  }

  async function handleSubmit(payload: Record<string, unknown>, nestedChanges: Record<string, { items: Record<string, unknown>[]; removedIds: string[] }> = {}) {
    if (!modalState.section) return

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

      setModalState({ open: false, mode: 'create' })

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

  async function handleDelete(row: Record<string, unknown>, section: SectionDefinition = currentSection) {
    const id = row[section.entityIdKey]
    if (!id || !window.confirm('¿Deseas eliminar este registro?')) return

    try {
      await deleteRecord(`${section.endpoint}/${id}`)
      setRowsBySection((current) => ({
        ...current,
        [section.key]: (current[section.key] ?? []).filter((item) => String(item[section.entityIdKey]) !== String(id)),
      }))
    } catch (error) {
      console.error(error)
      const message = error instanceof Error ? error.message : 'No se pudo eliminar el registro'
      setLoginError(message)
    }
  }

  async function handleViewRecord(row: Record<string, unknown>) {
    const id = String(row[currentSection.entityIdKey] ?? '')
    if (!id) return

    setPreviewLoading(true)
    try {
      const data = await readJson<Array<{ media_dir?: string }>>(
        `${currentSection.endpoint}/${id}/media`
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
    await downloadImportTemplate(currentSection)
  }

  /** Abre el formulario de creación del dato que se quiere aportar según el criterio de monitoreo. */
  function handleCriterionAction(key: string) {
    const sectionKeysByCriterion: Record<string, SectionKey> = {
      logo: 'comunidades',
      descripcion: 'comunidades',
      fotos: 'comunidades',
      lider_definido: 'miembros',
      mas_de_10_miembros: 'miembros',
      contacto: 'comunidades',
      redes_sociales: 'comunidades',
      hasta_3_posts: 'posts',
      hasta_3_productos: 'productos',
      hasta_1_ruta: 'rutas',
    }
    const sectionKey = sectionKeysByCriterion[key] ?? 'comunidades'
    const section = sections.find((item) => item.key === sectionKey) ?? currentSection
    openCreateModalFor(section)
  }

  /** Abre la comunidad en la plataforma pública. */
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
      onEdit: () => openEditModal(row),
      onDelete: () => handleDelete(row),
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

  if (authState === 'guest') {
    return (
      <AuthScreen
        username={username}
        password={password}
        error={loginError}
        onUsernameChange={setUsername}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
      />
    )
  }

  return (
    <div className="app-shell">
      <Sidebar
        sections={sections}
        sectionsByCategory={sectionsByCategory}
        activeSection={activeSection}
        onSelect={setActiveSection}
        onLogout={handleLogout}
        user={authUser}
      />

      <main className="main-panel">
        <HeaderPanel section={currentSection} recordsCount={rowsBySection[currentSection.key]?.length ?? 0} user={authUser} />

        <section className="panel-card fade-in">
          <ListToolbar
            title={currentSection.label}
            subtitle="Datos en vivo desde las rutas del backend."
            query={query}
            onQueryChange={setQuery}
            onAdd={currentSection.canMutate !== false ? openCreateModal : undefined}
            canAdd={currentSection.canMutate !== false}
            showViewToggle={Boolean(currentSection.supportsCardView)}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onExport={handleExport}
            onImportFile={handleImportFile}
            onDownloadTemplate={handleDownloadTemplate}
          />

          {loginError ? <p className="auth-error">{loginError}</p> : null}

          {sectionError ? <p className="auth-error">No se pudo conectar con el backend: {sectionError}</p> : null}

          {loading ? (
            <div className="empty-state">
              <Loader2 className="spin" size={18} /> Cargando datos del panel…
            </div>
          ) : currentSection.key === 'monitoring' ? (
            <MonitoringView
              rows={visibleRows}
              emptyMessage={currentSection.emptyMessage ?? 'Sin datos.'}
              onView={handleViewMonitoringCommunity}
              onEdit={(row) => openEditModal(row, sections.find((item) => item.key === 'comunidades') ?? currentSection)}
              onDelete={(row) => handleDelete(row, sections.find((item) => item.key === 'comunidades') ?? currentSection)}
              onCriterion={handleCriterionAction}
            />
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
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                  onView={currentSection.supportsCardView ? handleViewRecord : undefined}
                  formatValue={formatValue}
                  resolveApiPath={resolveApiPath}
                />
              )}
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </section>

        <EntityModal
          isOpen={modalState.open}
          title={modalState.mode === 'edit' ? 'Editar registro' : 'Crear registro'}
          fields={currentSection.formFields}
          initialValues={modalState.initialValues ?? {}}
          onClose={() => setModalState({ open: false, mode: 'create' })}
          onSubmit={handleSubmit}
          isSubmitting={submitting}
        />
        {previewPost ? (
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
