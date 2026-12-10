import { Camera, Star, Upload, X } from 'lucide-react'
import type { ClipboardEvent } from 'react'
import type { FormField } from '../../types'
import type { NestedItem, SelectOption } from './types'
import { resolveAssetPath } from '../../lib/api'
import { ActionButton } from '../ActionButton'

/** Opcional: sobre-escribe origen/modo al agregar un recurso. */
export type AddMediaOptions = {
  mode?: 'file' | 'url' | 'existing'
  value?: string
  file?: File
}

function clipboardExtension(type: string): string {
  const subtype = type.split('/')[1]?.split(';')[0]?.split('+')[0] || 'bin'
  if (subtype === 'jpeg') return 'jpg'
  if (subtype === 'svg') return 'svg'
  return subtype.replace(/[^a-z0-9.-]/gi, '') || 'bin'
}

function prepareClipboardFile(file: File, index: number): File {
  if (file.name) return file
  const extension = clipboardExtension(file.type)
  return new File([file], `clipboard-${Date.now()}-${index}.${extension}`, {
    type: file.type || 'application/octet-stream',
    lastModified: file.lastModified || Date.now(),
  })
}

type MediaFieldProps = {
  field: FormField
  value: unknown
  options: SelectOption[]
  mode: 'file' | 'url' | 'existing'
  mediaUrl: string
  selectedExisting: string
  nestedItems: NestedItem[]
  directMediaData?: { fileData?: string; fileName?: string }
  fileInputRef: (element: HTMLInputElement | null) => void
  onModeChange: (mode: 'file' | 'url' | 'existing') => void
  onMediaUrlChange: (value: string) => void
  onSelectedExistingChange: (value: string) => void
  /** Agregar recurso; puede recibir origen/modo explícito (evita esperar `setState`). */
  onAddMedia: (options?: AddMediaOptions) => void | Promise<void>
  onRemoveNestedItem: (item: NestedItem) => void
  /** Seleccionar recurso como portada y moverlo al inicio. */
  onSetCover?: (item: NestedItem) => void
  onOpenAssetPicker: () => void
  onAssetSelect: (asset: { id: string; name: string; path: string }) => void
  /** Discard / clear the currently added resource. */
  onClear?: () => void
}

export function MediaField({
  field,
  value,
  options,
  mode,
  mediaUrl,
  selectedExisting,
  nestedItems,
  directMediaData,
  fileInputRef,
  onModeChange,
  onMediaUrlChange,
  onSelectedExistingChange,
  onAddMedia,
  onRemoveNestedItem,
  onSetCover,
  onOpenAssetPicker,
  onAssetSelect,
  onClear,
}: MediaFieldProps) {
  const allowUrl = field.allowUrl ?? false
  const allowExisting = field.allowExisting ?? false
  const isDirect = !field.nestedEndpoint
  const previewValue = directMediaData?.fileData ?? String(value ?? '')
  const resolvedPreview = previewValue && !previewValue.startsWith('data:') ? resolveAssetPath(previewValue) : previewValue
  const isVideoPreview = /^data:video\//i.test(previewValue) || /\.(mp4|webm|mov|ogg)$/i.test(previewValue)
  const labelText = field.required ? field.label : `${field.label} (opcional)`

  // MediaField que solo recibe un recurso (no anidado).
  const isSingle = isDirect
  const supportsCoverSelection = Boolean(field.coverSelection) && !isDirect

  function renderDirectPreviewInner() {
    if (!previewValue) return null
    if (field.key === 'avatar_dir') return <img src={resolvedPreview ?? previewValue} alt="Vista previa del avatar" />
    if (isVideoPreview) return <video src={resolvedPreview ?? previewValue} controls className="preview-thumb-video" />
    return <img src={resolvedPreview ?? previewValue} alt="Vista previa" />
  }

  const previewBlock = (
    <div className="direct-resource-preview">
      {renderDirectPreviewInner()}
      {/* X en la esquina superior derecha de la miniatura para descartar */}
      {onClear && previewValue ? (
        <span className="media-clear-corner">
          <ActionButton label="Descartar recurso" icon={X} variant="destructive" onClick={onClear} />
        </span>
      ) : null}
    </div>
  )

  function nestedItemSource(item: NestedItem): string {
    if (item.fileData) return String(item.fileData)
    const raw = String(item.media_dir ?? '')
    if (!raw) return ''
    if (raw.startsWith('data:')) return raw
    return resolveAssetPath(raw)
  }

  function nestedItemName(item: NestedItem): string {
    return String(item.fileName ?? item.media_dir ?? 'Sin ruta')
  }

  function nestedItemIsVideo(item: NestedItem): boolean {
    const src = String(item.fileData ?? item.media_dir ?? '')
    return /^data:video\//i.test(src) || /\.(mp4|webm|mov|ogg)$/i.test(src)
  }

  async function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    const clipboardData = event.clipboardData
    if (!clipboardData) return

    let files = Array.from(clipboardData.files ?? [])
    if (!files.length) {
      for (const item of Array.from(clipboardData.items ?? [])) {
        if (item.kind !== 'file') continue
        const file = item.getAsFile()
        if (file) files.push(file)
      }
    }

    if (!files.length) return
    event.preventDefault()
    await addSelectedFiles(files.map((file, index) => prepareClipboardFile(file, index)))
  }

  function addUrlResource() {
    const value = mediaUrl.trim()
    if (!value) return
    void onAddMedia({ mode: 'url', value })
    onMediaUrlChange('')
  }

  async function addSelectedFiles(files: File[]) {
    if (!files.length) return

    if (isDirect) {
      await onAddMedia({ mode: 'file', file: files[0] })
      return
    }

    // Campos anidados admiten varios archivos; conservamos el orden seleccionado.
    for (const file of files) {
      await onAddMedia({ mode: 'file', file })
    }
  }

  const modes = (
    <div className="media-methods">
      <button type="button" className={mode === 'file' ? 'media-method active' : 'media-method'} onClick={() => onModeChange('file')}>
        Archivo
      </button>
      {allowUrl ? (
        <button type="button" className={mode === 'url' ? 'media-method active' : 'media-method'} onClick={() => onModeChange('url')}>
          URL
        </button>
      ) : null}
      {allowExisting ? (
        <button type="button" className={mode === 'existing' ? 'media-method active' : 'media-method'} onClick={() => onModeChange('existing')}>
          Existente
        </button>
      ) : null}
    </div>
  )

  const source = (
    <div className="media-source">
      {mode === 'file' ? (
        supportsCoverSelection ? (
          <label className="btn btn-secondary media-upload-button">
            <Upload size={14} /> <span>Subir archivo</span>
            <input
              ref={fileInputRef}
              type="file"
              accept={field.accept ?? (field.key === 'avatar_dir' ? 'image/*' : 'image/*,video/*')}
              multiple={!isDirect}
              onChange={(event) => { void addSelectedFiles(Array.from(event.target.files ?? [])) }}
              style={{ display: 'none' }}
              aria-hidden="true"
              tabIndex={-1}
            />
          </label>
        ) : (
          <input
            ref={fileInputRef}
            type="file"
            accept={field.accept ?? (field.key === 'avatar_dir' ? 'image/*' : 'image/*,video/*')}
            multiple={!isDirect}
            onChange={(event) => { void addSelectedFiles(Array.from(event.target.files ?? [])) }}
          />
        )
      ) : null}

      {allowUrl && mode === 'url' ? (
        <div className={supportsCoverSelection ? 'media-url-row' : undefined}>
          <input
            id={field.key}
            required={field.required}
            placeholder={field.placeholder ?? (supportsCoverSelection ? 'Pega la URL de una imagen y pulsa Añadir URL' : labelText)}
            type="text"
            value={mediaUrl}
            onChange={(event) => onMediaUrlChange(event.target.value)}
            onBlur={supportsCoverSelection ? undefined : (event) => { const v = event.target.value.trim(); if (v) onAddMedia({ mode: 'url', value: v }) }}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); if (supportsCoverSelection) addUrlResource(); else { const v = event.currentTarget.value.trim(); if (v) onAddMedia({ mode: 'url', value: v }) } } }}
          />
          {supportsCoverSelection ? <button type="button" className="btn btn-secondary btn-sm" onClick={addUrlResource}>+ Añadir URL</button> : null}
        </div>
      ) : null}

      {allowExisting && mode === 'existing' ? (
        <div className="asset-picker-existing">
          <select
            id={field.key}
            value={selectedExisting}
            onChange={(event) => { const v = event.target.value; onSelectedExistingChange(v); if (v) onAddMedia({ mode: 'existing', value: v }) }}
          >
            <option value="">Selecciona recurso existente</option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenAssetPicker}>
            Examinar todos los recursos
          </button>
        </div>
      ) : null}
    </div>
  )

  if (isSingle) {
    // 2 columnas: (1) controles actuales · (2) miniatura o placeholder `Camera`
    return (
      <div className="field media-field media-field-single" onPaste={(event) => { void handlePaste(event) }}>
        <span>{labelText}</span>
        <div className="media-single-grid">
          <div className="media-single-controls">
            {modes}
            {source}
          </div>
          <div className="media-single-preview">
            {previewValue ? (
              previewBlock
            ) : (
              <div className="media-single-preview-wrap">
                <div className="media-placeholder"><Camera size={28} /></div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Campo de recurso anidado (múltiples recursos): lista + agregar
  return (
    <div className={`field media-field${supportsCoverSelection ? ' media-field-cover-selection' : ''}`} onPaste={(event) => { void handlePaste(event) }}>
      <span>{labelText} {supportsCoverSelection ? `(${nestedItems.length})` : ''}</span>
      {supportsCoverSelection ? <p className="media-cover-help">Agrega múltiples fotografías. La primera será la portada; marca con estrella cualquier otra para colocarla primero.</p> : null}
      {modes}
      {source}
      <div className={`nested-list${supportsCoverSelection ? ' cover-grid' : ''}`}>
        {nestedItems.length ? nestedItems.map((item, index) => (
          <div
            key={String(item.id ?? String(item.media_dir))}
            className={`nested-list-item${supportsCoverSelection ? ' cover-resource-item' : ''}${supportsCoverSelection && index === 0 ? ' is-cover' : ''}`}
          >
            {item.media_dir ? (
              nestedItemIsVideo(item) ? (
                <video src={nestedItemSource(item)} muted className="nested-media-preview" />
              ) : (
                <img src={nestedItemSource(item)} alt={`Recurso de ${nestedItemName(item)}`} />
              )
            ) : null}
            <span title={nestedItemName(item)}>{nestedItemName(item)}</span>
            {supportsCoverSelection ? (
              index === 0 ? (
                <span className="cover-badge"><Star size={12} /> Portada</span>
              ) : (
                <button type="button" className="cover-select-button" title="Establecer como portada" aria-label="Establecer como portada" onClick={() => onSetCover?.(item)}>
                  <Star size={14} /> <span>Establecer como portada</span>
                </button>
              )
            ) : null}
            <button type="button" className="btn btn-destructive btn-sm" title={supportsCoverSelection ? 'Quitar imagen' : undefined} onClick={() => onRemoveNestedItem(item)}>
              {supportsCoverSelection ? <><X size={12} /> Quitar</> : 'Eliminar'}
            </button>
          </div>
        )) : <div className="nested-list-empty">{supportsCoverSelection ? 'Aún no has agregado imágenes a este producto.' : 'No hay recursos agregados.'}</div>}
      </div>
    </div>
  )
}
