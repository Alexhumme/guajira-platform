import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export type FieldType = 'text' | 'number' | 'textarea' | 'checkbox' | 'date' | 'select' | 'password' | 'media' | 'subcrud'

export type SectionCategory = 'gestion' | 'contenido' | 'territorio' | 'sistema'

export type FormField = {
  key: string
  label: string
  type?: FieldType
  required?: boolean
  defaultValue?: string | number | boolean | null
  placeholder?: string
  options?: Array<{ value: string; label: string }>
  optionSource?: string
  suggestions?: string[]
  nestedEndpoint?: string
  nestedCollectionKey?: string
  nestedListKey?: string
  nestedFields?: FormField[]
  allowUpload?: boolean
  allowUrl?: boolean
  allowExisting?: boolean
  existingSource?: string
  uploadEndpoint?: string
  /** Seleccionar el primer recurso como portada y reordenar recursos. */
  coverSelection?: boolean
  /** MIME accept para inputs de archivo (por defecto imagen + video). */
  accept?: string
}

export type ColumnDefinition = {
  key: string
  label: string
  render?: (row: Record<string, unknown>) => ReactNode
}

export type SectionDefinition = {
  key: SectionKey
  label: string
  endpoint: string
  description: string
  icon: LucideIcon
  entityIdKey: string
  category: SectionCategory
  canMutate?: boolean
  columns: ColumnDefinition[]
  formFields: FormField[]
  emptyMessage?: string
  /** Permite alternar entre vista de tabla y vista de tarjetas en la toolbar */
  supportsCardView?: boolean
  /** Campo único usado para detectar duplicados al importar (ej: cedula en miembros) */
  duplicateField?: string
}

export type SectionKey =
  | 'monitoring'
  | 'roles'
  | 'tipos'
  | 'departamentos'
  | 'municipios'
  | 'comunidades'
  | 'asociaciones'
  | 'miembros'
  | 'admins'
  | 'productos'
  | 'rutas'
  | 'categorias'
  | 'posts'

export type AuthUser = {
  id_admin?: number
  username?: string
}
