import type { FormField } from '../../types'

export type SelectOption = { value: string; label: string }

export type NestedItem = Record<string, unknown> & {
  id?: string
  isNew?: boolean
  isExisting?: boolean
  fileData?: string
  fileName?: string
}

export type NestedChanges = Record<string, { items: NestedItem[]; removedIds: string[]; orderedIds?: string[] }>

export type EntityModalProps = {
  isOpen: boolean
  title: string
  fields: FormField[]
  /** Cuando se define, reemplaza temporalmente la lista de campos del formulario (mini formulario). */
  fieldsOverride?: FormField[]
  initialValues: Record<string, unknown>
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>, nestedChanges: NestedChanges) => void
  isSubmitting?: boolean
  submitLabel?: string
}
