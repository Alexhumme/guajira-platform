import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Image, Film, Folder, ImageIcon as LucideImage } from 'lucide-react'
import { resolveAssetPath } from '../../lib/api'

type AssetPickerItem = {
  id: string
  name: string
  path: string
  type: 'image' | 'video' | 'other'
  category: string
  folder: string
}

type AssetPickerModalProps = {
  isOpen: boolean
  onClose: () => void
  onSelect: (asset: AssetPickerItem) => void
  existingValue?: string
}

const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.ico']
const VIDEO_EXTS = ['.mp4', '.webm', '.mov', '.ogg', '.avi', '.mkv']

function getAssetType(name: string): 'image' | 'video' | 'other' {
  const ext = name.toLowerCase().substring(name.lastIndexOf('.'))
  if (VIDEO_EXTS.includes(ext)) return 'video'
  if (IMAGE_EXTS.includes(ext)) return 'image'
  return 'other'
}

export function AssetPickerModal({
  isOpen,
  onClose,
  onSelect,
  existingValue,
}: AssetPickerModalProps) {
  const [search, setSearch] = useState('')
  const [assets, setAssets] = useState<AssetPickerItem[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('todos')
  const [categories, setCategories] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    inputRef.current?.focus()
    fetchExistingAssets()
  }, [isOpen])

  async function fetchExistingAssets() {
    try {
      // Obtener todas las carpetas de recursos (uploads)
      const [media] = await fetch(resolveApiPath('/api/monitoring/comunidades/1'), {
        credentials: 'include',
      }).then((r) => r.json())

      // Como no hay un endpoint directo para listar archivos, construimos una lista
      // simulada a partir de los assets conocidos del sistema
      const knownAssets: AssetPickerItem[] = [
        // Estas se poblarían desde el servidor en una implementación completa
      ]
      setAssets(knownAssets)
      setCategories(['todos'])
    } catch (e) {
      console.error('No se pudieron cargar los recursos existentes:', e)
    }
  }

  const filteredAssets = useMemo(() => {
    const term = search.toLowerCase()
    return assets.filter((a) => {
      const matchesCategory = selectedCategory === 'todos' || a.category === selectedCategory
      const matchesSearch = a.name.toLowerCase().includes(term) || a.folder.toLowerCase().includes(term)
      return matchesCategory && matchesSearch
    })
  }, [assets, search, selectedCategory])

  if (!isOpen) return null

  return (
    <div className="modal-backdrop" style={{ zIndex: 60 }}>
      <div className="modal-card asset-picker-modal">
        <div className="asset-picker-header">
          <input
            ref={inputRef}
            type="text"
            placeholder="Buscar recursos…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="asset-picker-body">
          <div className="asset-picker-sidebar">
            <h5>Categorías</h5>
            {categories.map((cat) => (
              <div
                key={cat}
                className={`asset-picker-cat ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </div>
            ))}
          </div>
          <div className="asset-picker-main">
            <div className="asset-grid">
              {filteredAssets.length === 0 ? (
                <div className="nested-list-empty">No se encontraron recursos.</div>
              ) : (
                filteredAssets.map((asset) => (
                  <div
                    key={asset.id}
                    className={`asset-card ${existingValue === asset.path ? 'selected' : ''}`}
                    onClick={() => {
                      onSelect(asset)
                      onClose()
                    }}
                  >
                    {asset.type === 'image' ? (
                      <img
                        className="asset-thumb"
                        src={resolveAssetPath(asset.path)}
                        alt={asset.name}
                        onError={(e) => {
                          const target = e.target as HTMLImageElement
                          target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTYwIiBoZWlnaHQ9IjEyMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIiB2aWV3Qm94PSIwIDAgMTYwIDEyMCI+PHJlY3Qgd2lkdGg9IjE2MCIgaGVpZ2h0PSIxMjAiIGZpbGw9IiNjZmQ0ZGIiLz48dGV4dCB4PSI1MCUiIHk9IjUwJSIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzZiNzI4MSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZHk9Ii4zZW0iPk5vIGltYWdlPC90ZXh0Pjwvc3ZnPg=='
                        }}
                      />
                    ) : asset.type === 'video' ? (
                      <div className="asset-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                        <Film size={24} />
                      </div>
                    ) : (
                      <div className="asset-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-muted-foreground)' }}>
                        <Folder size={24} />
                      </div>
                    )}
                    <div className="asset-info">
                      <div className="asset-name">{asset.name}</div>
                      <div className="asset-path">{asset.path}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
