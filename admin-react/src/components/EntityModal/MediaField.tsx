import { Camera, X } from 'lucide-react'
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
        <input
          ref={fileInputRef}
          type="file"
          accept={field.key === 'avatar_dir' ? 'image/*' : 'image/*,video/*'}
          multiple={!isDirect}
          onChange={(event) => { void addSelectedFiles(Array.from(event.target.files ?? [])) }}
        />
      ) : null}

      {allowUrl && mode === 'url' ? (
        <input
          id={field.key}
          required={field.required}
          placeholder={field.placeholder ?? labelText}
          type="text"
          value={mediaUrl}
          onChange={(event) => onMediaUrlChange(event.target.value)}
          onBlur={(event) => { const v = event.target.value.trim(); if (v) onAddMedia({ mode: 'url', value: v }) }}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); const v = event.currentTarget.value.trim(); if (v) onAddMedia({ mode: 'url', value: v }) } }}
        />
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
      <div className="field media-field media-field-single">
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
    <div className="field media-field">
      <span>{labelText}</span>
      {modes}
      {source}
      <button type="button" className="btn btn-secondary" onClick={() => void onAddMedia()}>
        Agregar recurso
      </button>
      <div className="nested-list">
        {nestedItems.length ? nestedItems.map((item) => (
          <div key={String(item.id ?? String(item.media_dir))} className="nested-list-item">
            {item.media_dir ? <img src={resolveAssetPath(String(item.media_dir))} alt={`Recurso de ${String(item.media_dir)}`} /> : null}
            <span>{String(item.media_dir ?? 'Sin ruta')}</span>
            <button type="button" className="btn btn-destructive btn-sm" onClick={() => onRemoveNestedItem(item)}>
              Eliminar
            </button>
          </div>
        )) : <div className="nested-list-empty">No hay recursos agregados.</div>}
      </div>
    </div>
  )
}
