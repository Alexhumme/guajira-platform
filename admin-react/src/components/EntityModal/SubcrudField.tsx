import { useEffect, useState } from 'react'
import type { FormField } from '../../types'
import { readJson } from '../../lib/api'
import { CascadingMemberSelect, type MemberRecord } from './CascadingMemberSelect'
import { createOptionsFromRecords } from './helpers'
import type { NestedItem, SelectOption } from './types'

type SubcrudFieldProps = {
  field: FormField
  items: NestedItem[]
  draft: Record<string, unknown>
  optionsByField: Record<string, SelectOption[]>
  onDraftChange: (fieldKey: string, value: unknown) => void
  onAdd: () => void
  onRemove: (item: NestedItem) => void
}

export function SubcrudField({ field, items, draft, optionsByField, onDraftChange, onAdd, onRemove }: SubcrudFieldProps) {
  const labelText = field.required ? field.label : `${field.label} (opcional)`
  const nestedFields = field.nestedFields ?? []
  const hasMemberSelect = nestedFields.some((nestedField) => nestedField.key === 'id_miembro' && nestedField.type === 'select')
  const hasCommunityField = nestedFields.some((nestedField) => nestedField.key === 'id_comunidad')
  const [communityOptions, setCommunityOptions] = useState<SelectOption[]>([])
  const [memberRecords, setMemberRecords] = useState<MemberRecord[]>([])

  useEffect(() => {
    if (!hasMemberSelect) return
    let mounted = true

    void Promise.all([
      readJson<MemberRecord[]>('/api/comunidades').catch(() => [] as MemberRecord[]),
      readJson<MemberRecord[]>('/api/miembros').catch(() => [] as MemberRecord[]),
    ]).then(([communities, members]) => {
      if (!mounted) return
      setCommunityOptions(createOptionsFromRecords(Array.isArray(communities) ? communities : []))
      setMemberRecords(Array.isArray(members) ? members : [])
    })

    return () => { mounted = false }
  }, [hasMemberSelect])

  const itemLabel = (item: NestedItem) => field.nestedFields
    ?.map((nestedField) => {
      const value = item[nestedField.key]
      if (!value) return ''

      if (nestedField.type === 'select') {
        const option = (optionsByField[nestedField.key] ?? nestedField.options ?? [])
          .find((candidate) => candidate.value === String(value))
        return option?.label ?? String(value)
      }

      return String(value)
    })
    .filter(Boolean)
    .join(' • ') || 'Registro'

  return (
    <div className="field subcrud-field">
      <div className="subcrud-header">
        <h4>{labelText}</h4>
        <p>Agrega y administra los registros vinculados.</p>
      </div>
      <div className="subcrud-fields subcrud-grid">
        {nestedFields.map((nestedField) => {
          if (nestedField.key === 'id_miembro' && nestedField.type === 'select') {
            return (
              <div key={nestedField.key} className="subcrud-grid-item subcrud-grid-item-member-cascade">
                <CascadingMemberSelect
                  id={`${field.key}-${nestedField.key}`}
                  label={nestedField.label}
                  required={nestedField.required}
                  memberValue={draft[nestedField.key] ?? ''}
                  communityValue={draft.id_comunidad ?? ''}
                  communityOptions={communityOptions}
                  memberRecords={memberRecords}
                  onCommunityChange={(value) => { onDraftChange('id_comunidad', value); onDraftChange('id_miembro', '') }}
                  onMemberChange={(value) => onDraftChange('id_miembro', value)}
                  showCommunity={!hasCommunityField}
                />
              </div>
            )
          }

          if (nestedField.key === 'id_comunidad' && hasMemberSelect) {
            return (
              <div key={nestedField.key} className="subcrud-grid-item">
                <label className="field nested-field" htmlFor={`${field.key}-${nestedField.key}`}>
                  <span>{nestedField.label}</span>
                  <select
                    id={`${field.key}-${nestedField.key}`}
                    value={String(draft[nestedField.key] ?? '')}
                    onChange={(event) => { onDraftChange('id_comunidad', event.target.value); onDraftChange('id_miembro', '') }}
                  >
                    <option value="">Selecciona una comunidad</option>
                    {(communityOptions.length ? communityOptions : (nestedField.options ?? [])).map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            )
          }

          return (
            <div key={nestedField.key} className="subcrud-grid-item">
              <label className="field nested-field" htmlFor={`${field.key}-${nestedField.key}`}>
                <span>{nestedField.label}</span>
                {nestedField.type === 'select' ? (
                  <select
                    id={`${field.key}-${nestedField.key}`}
                    value={String(draft[nestedField.key] ?? '')}
                    onChange={(event) => onDraftChange(nestedField.key, event.target.value)}
                  >
                    <option value="">Selecciona una opción</option>
                    {(optionsByField[nestedField.key] ?? nestedField.options ?? []).map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                ) : nestedField.type === 'text' && nestedField.suggestions ? (
                  <>
                    <input
                      id={`${field.key}-${nestedField.key}`}
                      placeholder={nestedField.placeholder ?? nestedField.label}
                      value={String(draft[nestedField.key] ?? '')}
                      list={`datalist-${field.key}-${nestedField.key}`}
                      onChange={(event) => onDraftChange(nestedField.key, event.target.value)}
                    />
                    <datalist id={`datalist-${field.key}-${nestedField.key}`}>
                      {nestedField.suggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  </>
                ) : (
                  <input
                    id={`${field.key}-${nestedField.key}`}
                    placeholder={nestedField.placeholder ?? nestedField.label}
                    value={String(draft[nestedField.key] ?? '')}
                    onChange={(event) => onDraftChange(nestedField.key, event.target.value)}
                  />
                )}
              </label>
            </div>
          )
        })}
        <button type="button" className="btn btn-secondary" onClick={onAdd} style={{ gridColumn: '1 / -1' }}>
          Agregar {field.label}
        </button>
      </div>
      <div className="nested-list">
        {items.length ? items.map((item) => (
          <div key={String(item.id ?? JSON.stringify(item))} className="nested-list-item">
            <span>{itemLabel(item)}</span>
            <button type="button" className="btn btn-destructive btn-sm" onClick={() => onRemove(item)}>
              Eliminar
            </button>
          </div>
        )) : (
          <div className="nested-list-empty">No hay elementos agregados.</div>
        )}
      </div>
    </div>
  )
}
