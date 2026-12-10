import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { readJson, resolveApiPath } from '../../lib/api'
import type { FormField } from '../../types'
import type { EntityModalProps, NestedChanges, NestedItem, SelectOption } from './types'
import { normalizeFieldValue, createOptionsFromRecords, interpolatePath, fileToDataURL, guessOptionLabel, guessOptionValue } from './helpers'
import { FieldInput } from './FieldInput'
import { CascadingMemberSelect, type MemberRecord } from './CascadingMemberSelect'
import { MediaField } from './MediaField'
import { SubcrudField } from './SubcrudField'
import { AssetPickerModal } from './AssetPickerModal'

function nestedItemKey(item: NestedItem): string {
  return String(item.id ?? item.media_dir ?? '')
}

function resolveNestedEntityId(field: FormField, initialValues: Record<string, unknown>): unknown {
  const endpoint = (field.nestedEndpoint ?? '').replace(/\/+$/, '')
  let preferredKey: string | undefined

  if (endpoint.endsWith('/api/productos')) preferredKey = 'id_producto'
  else if (endpoint.endsWith('/api/comunidades')) preferredKey = 'id_comunidad'
  else if (endpoint.endsWith('/api/rutas')) preferredKey = 'id_ruta'
  else if (endpoint.endsWith('/api/posts')) preferredKey = 'id_post'
  else if (endpoint.endsWith('/api/asociaciones')) preferredKey = 'id_asociacion'

  // No usar `id_comunidad`, `id_miembro`, etc. como id del propietario anidado.
  if (preferredKey) return initialValues[preferredKey]

  return initialValues.id_comunidad
    ?? initialValues.id
    ?? Object.entries(initialValues).find(([key]) => key.startsWith('id_'))?.[1]
}

// Extrae el mensaje de error que devolvió el backend al subir un archivo.
async function uploadErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json()
    if (body && typeof body.message === 'string' && body.message) return body.message
  } catch {
    // cuerpo no JSON: usar el mensaje genérico
  }
  return 'No se pudo subir el archivo'
}

export function EntityModal({ isOpen, title, fields, fieldsOverride, initialValues, onClose, onSubmit, isSubmitting = false, submitLabel }: EntityModalProps) {
  const visibleFields = fieldsOverride ?? fields
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [optionsByField, setOptionsByField] = useState<Record<string, SelectOption[]>>({})
  const [nestedOptionsByField, setNestedOptionsByField] = useState<Record<string, Record<string, SelectOption[]>>>({})
  const [nestedItemsByField, setNestedItemsByField] = useState<Record<string, NestedItem[]>>({})
  const [nestedRemovedByField, setNestedRemovedByField] = useState<Record<string, string[]>>({})
  const [existingOptionsByField, setExistingOptionsByField] = useState<Record<string, SelectOption[]>>({})
  const [mediaUrlByField, setMediaUrlByField] = useState<Record<string, string>>({})
  const [selectedExistingByField, setSelectedExistingByField] = useState<Record<string, string>>({})
  const [mediaModeByField, setMediaModeByField] = useState<Record<string, 'file' | 'url' | 'existing'>>({})
  const [directMediaDataByField, setDirectMediaDataByField] = useState<Record<string, { fileData?: string; fileName?: string }>>({})
  const [nestedDraftByField, setNestedDraftByField] = useState<Record<string, Record<string, unknown>>>({})
  const [memberRecords, setMemberRecords] = useState<MemberRecord[]>([])
  const [communityOptions, setCommunityOptions] = useState<SelectOption[]>([])
  const [assetPickerOpen, setAssetPickerOpen] = useState(false)
  const [assetPickerField, setAssetPickerField] = useState<FormField | null>(null)
  const [assetPickerValue, setAssetPickerValue] = useState<string>('')
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  useEffect(() => {
    if (!isOpen) return

    const nextValues = visibleFields.reduce<Record<string, unknown>>((accumulator, field) => {
      const fallback = field.defaultValue ?? ''
      accumulator[field.key] = normalizeFieldValue(field, initialValues[field.key] ?? fallback)
      return accumulator
    }, {})

    const needsMemberSelection = visibleFields.some((field) => field.key === 'id_miembro' && field.type === 'select')
    if (needsMemberSelection && nextValues.id_comunidad === undefined) nextValues.id_comunidad = initialValues.id_comunidad ?? ''

    setValues(nextValues)
    setOptionsByField({})
    setNestedOptionsByField({})
    setMemberRecords([])
    setCommunityOptions([])
    setNestedItemsByField({})
    setNestedRemovedByField({})
    setExistingOptionsByField({})
    setMediaUrlByField({})
    setSelectedExistingByField({})
    setDirectMediaDataByField({})
    setNestedDraftByField({})
    setMediaModeByField(visibleFields.reduce<Record<string, 'file' | 'url' | 'existing'>>((accumulator, field) => {
      if (field.type === 'media') accumulator[field.key] = initialValues[field.key] ? 'existing' : 'file'
      return accumulator
    }, {}))
  }, [visibleFields, initialValues, isOpen])

  useEffect(() => {
    if (!isOpen) return

    async function loadOptionsAndNestedItems() {
      const selectFields = visibleFields.filter((field) => field.type === 'select' && field.optionSource)
      const needsMemberSelection = visibleFields.some((field) => field.key === 'id_miembro' && field.type === 'select')
      const communityOptionsPromise = needsMemberSelection
        ? readJson<MemberRecord[]>('/api/comunidades')
          .then((rows) => createOptionsFromRecords(Array.isArray(rows) ? rows : []))
          .catch((error) => { console.error('No se pudieron cargar comunidades para miembro', error); return [] })
        : Promise.resolve<SelectOption[]>([])
      const nestedSelectFields = visibleFields.flatMap((field) => (field.type === 'subcrud' ? (field.nestedFields ?? [])
        .filter((nestedField) => nestedField.type === 'select' && nestedField.optionSource)
        .map((nestedField) => ({ parentKey: field.key, field: nestedField })) : []))
      // Se cargan opciones de recursos existentes para cualquier campo media/subcrud con fuente (p. ej. logo directo).
      const sourceFields = visibleFields.filter((field) => (field.type === 'media' || field.type === 'subcrud') && ((field.nestedEndpoint && field.nestedCollectionKey) || (field.allowExisting && field.existingSource)))
      const nestedFields = sourceFields.filter((field) => field.nestedEndpoint && field.nestedCollectionKey)
      // Campos con recursos existentes (`allowExisting` + `existingSource`), tengan o no endpoint anidado.
      const existingSourceFields = sourceFields.filter((field) => field.allowExisting && field.existingSource)

      const selectPromises = selectFields.map(async (field) => {
        try {
          const data = await readJson<MemberRecord[]>(field.optionSource!)
          const rows = Array.isArray(data) ? data : []
          if (field.key === 'id_miembro') setMemberRecords(rows)
          return { key: field.key, options: createOptionsFromRecords(rows) }
        } catch (error) {
          console.error('No se pudieron cargar opciones para', field.key, field.optionSource, error)
          if (field.key === 'id_miembro') setMemberRecords([])
          return { key: field.key, options: field.options ?? [] }
        }
      })

      const nestedSelectPromises = nestedSelectFields.map(async ({ parentKey, field }) => {
        try {
          const data = await readJson<Record<string, unknown>[]>(field.optionSource!)
          return { parentKey, key: field.key, options: createOptionsFromRecords(data) }
        } catch (error) {
          console.error('No se pudieron cargar opciones para', field.key, field.optionSource, error)
          return { parentKey, key: field.key, options: field.options ?? [] }
        }
      })
      // Opciones de recursos existentes para cualquier campo media/subcrud con `allowExisting` + `existingSource`.
      const existingOptionsPromises = existingSourceFields.map(async (field): Promise<{ key: string; options: SelectOption[] }> => {
        try {
          const resolvedSource = interpolatePath(field.existingSource!, initialValues)
          const data = await readJson<Array<string | Record<string, unknown>>>(resolvedSource)
          const options: SelectOption[] = Array.isArray(data)
            ? data.map((value) => {
              if (typeof value === 'string') return { value, label: value }
              if (value && typeof value.media_dir === 'string') return { value: value.media_dir, label: value.media_dir }
              return { value: guessOptionValue(value), label: guessOptionLabel(value) }
            })
            : []
          return { key: field.key, options }
        } catch (error) {
          console.error('No se pudieron cargar opciones existentes para', field.key, field.existingSource, error)
          return { key: field.key, options: [] }
        }
      })

      const nestedPromises = nestedFields.map(async (field) => {
        const items: NestedItem[] = []
        const removedIds: string[] = []

        const entityId = resolveNestedEntityId(field, initialValues)
        if (entityId && field.nestedEndpoint && field.nestedCollectionKey) {
          try {
            const path = `${field.nestedEndpoint}/${entityId}/${field.nestedCollectionKey}`
            const data = await readJson<Record<string, unknown>[]>(path)
            if (Array.isArray(data)) {
              items.push(...data.map((item) => ({
                ...item,
                id: String(item[field.nestedListKey ?? 'id'] ?? item.id ?? ''),
                isExisting: true,
              })))
            }
          } catch (error) {
            console.error('No se pudieron cargar elementos anidados para', field.key, error)
          }
        }

        return { key: field.key, items, removedIds }
      })

      const loadedSelects = await Promise.all(selectPromises)
      const loadedCommunityOptions = await communityOptionsPromise
      setCommunityOptions(loadedCommunityOptions)
      setOptionsByField(loadedSelects.reduce<Record<string, SelectOption[]>>((accumulator, item) => {
        accumulator[item.key] = item.options
        return accumulator
      }, {}))

      const loadedNestedSelects = await Promise.all(nestedSelectPromises)
      setNestedOptionsByField(loadedNestedSelects.reduce<Record<string, Record<string, SelectOption[]>>>((accumulator, item) => {
        accumulator[item.parentKey] = {
          ...accumulator[item.parentKey],
          [item.key]: item.options,
        }
        return accumulator
      }, {}))

      const loadedExisting = await Promise.all(existingOptionsPromises)
      setExistingOptionsByField(loadedExisting.reduce<Record<string, SelectOption[]>>((accumulator, item) => {
        accumulator[item.key] = item.options
        return accumulator
      }, {}))

      const loadedNested = await Promise.all(nestedPromises)
      setNestedItemsByField((current) => loadedNested.reduce<Record<string, NestedItem[]>>((accumulator, item) => {
        // Conservar recursos agregados por el usuario mientras se cargaban los existentes.
        const pendingNewItems = (current[item.key] ?? []).filter((currentItem) => currentItem.isNew)
        accumulator[item.key] = [...item.items, ...pendingNewItems]
        return accumulator
      }, { ...current }))
      setNestedRemovedByField((current) => loadedNested.reduce<Record<string, string[]>>((accumulator, item) => {
        accumulator[item.key] = item.removedIds
        return accumulator
      }, { ...current }))
    }

    void loadOptionsAndNestedItems()
  }, [visibleFields, initialValues, isOpen])

  const isDisabled = useMemo(() => isSubmitting, [isSubmitting])

  if (!isOpen) return null

  function handleChange(key: string, value: unknown) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  function handleMemberCommunityChange(communityValue: string) {
    setValues((current) => ({ ...current, id_comunidad: communityValue, id_miembro: '' }))
  }

  function handleNestedDraftChange(fieldKey: string, draftKey: string, value: unknown) {
    setNestedDraftByField((current) => ({
      ...current,
      [fieldKey]: {
        ...current[fieldKey],
        [draftKey]: value,
      },
    }))
  }

  function handleSetCoverImage(fieldKey: string, item: NestedItem) {
    setNestedItemsByField((current) => {
      const items = current[fieldKey] ?? []
      const index = items.findIndex((candidate) => nestedItemKey(candidate) === nestedItemKey(item))
      if (index <= 0) return current
      const selected = items[index]
      return {
        ...current,
        [fieldKey]: [selected, ...items.slice(0, index), ...items.slice(index + 1)],
      }
    })
  }

  function handleRemoveNestedItem(fieldKey: string, item: NestedItem) {
    setNestedItemsByField((current) => ({
      ...current,
      [fieldKey]: (current[fieldKey] ?? []).filter((currentItem) => currentItem.id !== item.id),
    }))

    if (item.isExisting && item.id) {
      setNestedRemovedByField((current) => ({
        ...current,
        [fieldKey]: [...(current[fieldKey] ?? []), String(item.id)],
      }))
    }
  }

  /** Discard the currently added resource for a (non-nested) media field. */
  function handleClearMedia(field: FormField) {
    const key = field.key
    setValues((current) => ({ ...current, [key]: '' }))
    setDirectMediaDataByField((current) => ({ ...current, [key]: {} }))
    setSelectedExistingByField((current) => ({ ...current, [key]: '' }))
    setMediaUrlByField((current) => ({ ...current, [key]: '' }))
    const fileInput = fileInputRefs.current[key]
    if (fileInput) fileInput.value = ''
  }

  async function handleAddMedia(field: FormField, options?: { mode?: 'file' | 'url' | 'existing'; value?: string; file?: File }) {
    const currentMode = options?.mode ?? mediaModeByField[field.key] ?? 'file'
    const currentValueRaw = typeof values[field.key] === 'string' ? (values[field.key] as string) : ''
    const currentValue = currentValueRaw.startsWith('data:') ? '' : currentValueRaw
    const existingValue = options?.value || selectedExistingByField[field.key] || currentValue
    const urlValue = options?.value ?? mediaUrlByField[field.key]
    const fileInput = fileInputRefs.current[field.key]
    const file = options?.file ?? fileInput?.files?.[0]

    let mediaDir: string | undefined
    let fileData: string | undefined
    let fileName: string | undefined

    if (currentMode === 'file' && file) {
      if (field.key === 'avatar_dir' && !file.type.startsWith('image/')) return
      fileData = await fileToDataURL(file)
      fileName = file.name
      mediaDir = file.name
    }

    if (currentMode === 'url' && urlValue) {
      mediaDir = String(urlValue).trim()
    }

    if (currentMode === 'existing' && existingValue) {
      mediaDir = existingValue
    }

    if (!mediaDir) return

    const isNested = Boolean(field.nestedEndpoint && field.nestedCollectionKey)
    const newItem: NestedItem = {
      id: `new-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      media_dir: mediaDir,
      fileData,
      fileName,
      isNew: true,
      isExisting: currentMode === 'existing',
    }

    if (isNested) {
      setNestedItemsByField((current) => ({
        ...current,
        [field.key]: [...(current[field.key] ?? []), newItem],
      }))
    } else {
      setValues((current) => ({
        ...current,
        [field.key]: currentMode === 'file' ? fileData ?? newItem.media_dir : newItem.media_dir,
      }))
      setDirectMediaDataByField((current) => ({
        ...current,
        [field.key]: {
          fileData,
          fileName,
        },
      }))
    }
    setMediaUrlByField((current) => ({ ...current, [field.key]: '' }))
    // En modo `existing` se conserva la selección para que el selector la muestre y se envíe;
    // para recursos anidados se limpia porque el recurso pasa a la lista anidada.
    setSelectedExistingByField((current) => ({
      ...current,
      [field.key]: currentMode === 'existing' && !isNested ? (mediaDir ?? current[field.key] ?? '') : '',
    }))
    if (fileInput) fileInput.value = ''
  }

  function handleAddSubcrudItem(field: FormField) {
    const draft = nestedDraftByField[field.key] ?? {}
    const missingRequired = field.nestedFields?.find((nestedField) => nestedField.required && !draft[nestedField.key])
    if (missingRequired) return

    const newItem: NestedItem = {
      id: `new-${Date.now()}`,
      ...draft,
      isNew: true,
    }

    setNestedItemsByField((current) => ({
      ...current,
      [field.key]: [...(current[field.key] ?? []), newItem],
    }))
    setNestedDraftByField((current) => ({ ...current, [field.key]: {} }))
  }

  async function uploadDirectField(field: FormField): Promise<string | undefined> {
    const fileInput = fileInputRefs.current[field.key]
    const file = fileInput?.files?.[0]
    const directData = directMediaDataByField[field.key]
    if (field.uploadEndpoint && directData?.fileData && directData.fileName) {
      const response = await fetch(resolveApiPath(field.uploadEndpoint), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileData: directData.fileData, fileName: directData.fileName }),
      })
      if (!response.ok) throw new Error(await uploadErrorMessage(response))
      const data = await response.json()
      return String(data.path ?? data.avatar_dir ?? data.media_dir ?? '')
    }
    if (file && field.uploadEndpoint) {
      const fileData = await fileToDataURL(file)
      const response = await fetch(resolveApiPath(field.uploadEndpoint), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileData, fileName: file.name }),
      })
      if (!response.ok) throw new Error(await uploadErrorMessage(response))
      const data = await response.json()
      return String(data.path ?? data.avatar_dir ?? data.media_dir ?? '')
    }
    return undefined
  }

  async function buildPayload() {
    const payload = { ...values }
    for (const field of visibleFields) {
      if (field.type !== 'media' || field.nestedEndpoint) continue
      const mode = mediaModeByField[field.key] ?? 'file'
      if (mode === 'file' && field.uploadEndpoint) {
        const uploaded = await uploadDirectField(field)
        if (uploaded) payload[field.key] = uploaded
      }
      if (mode === 'url') {
        payload[field.key] = mediaUrlByField[field.key] || values[field.key] || ''
      }
      if (mode === 'existing') {
        const currentRaw = typeof values[field.key] === 'string' ? (values[field.key] as string) : ''
        const currentValue = currentRaw.startsWith('data:') ? '' : currentRaw
        payload[field.key] = selectedExistingByField[field.key] || currentValue || ''
      }
    }
    return Object.entries(payload).reduce<Record<string, unknown>>((accumulator, [key, value]) => {
      accumulator[key] = value === '' ? null : value
      return accumulator
    }, {})
  }

  function buildNestedChanges() {
    return visibleFields.reduce<NestedChanges>((accumulator, field) => {
      if (field.type !== 'media' && field.type !== 'subcrud') return accumulator
      accumulator[field.key] = {
        items: nestedItemsByField[field.key] ?? [],
        removedIds: nestedRemovedByField[field.key] ?? [],
        orderedIds: (nestedItemsByField[field.key] ?? []).map((item) => nestedItemKey(item)),
      }
      return accumulator
    }, {})
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload = await buildPayload()
    onSubmit(payload, buildNestedChanges())
  }

  function openAssetPicker(field: FormField) {
    setAssetPickerField(field)
    setAssetPickerValue(selectedExistingByField[field.key] ?? values[field.key] ?? '')
    setAssetPickerOpen(true)
  }

  function handleAssetSelect(asset: { id: string; name: string; path: string }) {
    if (!assetPickerField) return
    const key = assetPickerField.key
    const isNested = Boolean(assetPickerField.nestedEndpoint && assetPickerField.nestedCollectionKey)
    setSelectedExistingByField((current) => ({ ...current, [key]: asset.path }))
    setMediaModeByField((current) => ({ ...current, [key]: 'existing' }))
    if (!isNested) {
      // Campo de recurso directo: reflejar la selección en el valor del formulario y la vista previa.
      setValues((current) => ({ ...current, [key]: asset.path }))
      setDirectMediaDataByField((current) => ({ ...current, [key]: {} }))
    }
    setAssetPickerValue(asset.path)
    setAssetPickerOpen(false)
    setAssetPickerField(null)
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <h3>{title}</h3>
          <button type="button" className="modal-close" onClick={onClose}>Cerrar</button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          {/* Campos de ancho corto en filas múltiples (grid) */}
          <div className="form-grid">
            {visibleFields
              .filter((f) => f.type !== 'textarea' && f.type !== 'media' && f.type !== 'subcrud')
              .map((field) => {
                const value = values[field.key]
                const options = optionsByField[field.key] ?? field.options ?? []
                const hasMemberSelect = visibleFields.some((candidate) => candidate.key === 'id_miembro' && candidate.type === 'select')
                const hasCommunityField = visibleFields.some((candidate) => candidate.key === 'id_comunidad')

                if (field.key === 'id_miembro' && field.type === 'select') {
                  return (
                    <div className="form-field-wrap form-field-wrap-member-cascade" key={field.key}>
                      <CascadingMemberSelect
                        id={field.key}
                        label={field.label}
                        required={field.required}
                        memberValue={value}
                        communityValue={values.id_comunidad ?? ''}
                        communityOptions={communityOptions}
                        memberRecords={memberRecords}
                        onCommunityChange={handleMemberCommunityChange}
                        onMemberChange={(nextValue) => handleChange('id_miembro', nextValue)}
                        showCommunity={!hasCommunityField}
                      />
                    </div>
                  )
                }

                if (field.key === 'id_comunidad' && hasMemberSelect) {
                  return (
                    <div className="form-field-wrap" key={field.key}>
                      <FieldInput
                        field={field}
                        value={value}
                        options={options}
                        onChange={(nextValue) => handleMemberCommunityChange(String(nextValue))}
                      />
                    </div>
                  )
                }

                return (
                  <div className="form-field-wrap" key={field.key}>
                    <FieldInput
                      field={field}
                      value={value}
                      options={options}
                      onChange={(nextValue) => handleChange(field.key, nextValue)}
                    />
                  </div>
                )
              })}
          </div>

          {/* Campos de ancho completo: textarea, media y subcrud */}
          {visibleFields
            .filter((f) => f.type === 'textarea' || f.type === 'media' || f.type === 'subcrud')
            .map((field) => {
              const value = values[field.key]
              const options = optionsByField[field.key] ?? field.options ?? []

              if (field.type === 'media') {
                return (
                  <MediaField
                    key={field.key}
                    field={field}
                    value={value}
                    options={existingOptionsByField[field.key] ?? []}
                    mode={mediaModeByField[field.key] ?? 'file'}
                    mediaUrl={mediaUrlByField[field.key] ?? ''}
                    selectedExisting={selectedExistingByField[field.key] || (typeof value === 'string' && !value.startsWith('data:') ? value : '')}
                    nestedItems={nestedItemsByField[field.key] ?? []}
                    directMediaData={directMediaDataByField[field.key]}
                    fileInputRef={(element) => { fileInputRefs.current[field.key] = element }}
                    onModeChange={(nextMode) => setMediaModeByField((current) => ({ ...current, [field.key]: nextMode }))}
                    onMediaUrlChange={(nextUrl) => setMediaUrlByField((current) => ({ ...current, [field.key]: nextUrl }))}
                    onSelectedExistingChange={(nextValue) => setSelectedExistingByField((current) => ({ ...current, [field.key]: nextValue }))}
                    onAddMedia={(options) => handleAddMedia(field, options)}
                    onRemoveNestedItem={(item) => handleRemoveNestedItem(field.key, item)}
                    onSetCover={(item) => handleSetCoverImage(field.key, item)}
                    onOpenAssetPicker={() => openAssetPicker(field)}
                    onAssetSelect={handleAssetSelect}
                    onClear={() => handleClearMedia(field)}
                  />
                )
              }

              if (field.type === 'subcrud') {
                return (
                  <SubcrudField
                    key={field.key}
                    field={field}
                    items={nestedItemsByField[field.key] ?? []}
                    draft={nestedDraftByField[field.key] ?? {}}
                    optionsByField={nestedOptionsByField[field.key] ?? {}}
                    onDraftChange={(draftKey, draftValue) => handleNestedDraftChange(field.key, draftKey, draftValue)}
                    onAdd={() => handleAddSubcrudItem(field)}
                    onRemove={(item) => handleRemoveNestedItem(field.key, item)}
                  />
                )
              }

              return (
                <FieldInput
                  key={field.key}
                  field={field}
                  value={value}
                  options={options}
                  onChange={(nextValue) => handleChange(field.key, nextValue)}
                />
              )
            })}
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={isDisabled}>{isSubmitting ? 'Guardando...' : submitLabel ?? 'Guardar'}</button>
          </div>
        </form>
      </div>
      <AssetPickerModal
        isOpen={assetPickerOpen}
        onClose={() => setAssetPickerOpen(false)}
        onSelect={handleAssetSelect}
        existingValue={assetPickerValue}
        source={assetPickerField?.existingSource ? interpolatePath(assetPickerField.existingSource, initialValues) : undefined}
      />
    </div>
  )
}
