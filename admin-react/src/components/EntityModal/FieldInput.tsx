import type { FormField } from '../../types'
import type { SelectOption } from './types'
import { normalizeBoolean } from './helpers'

type FieldInputProps = {
  field: FormField
  value: unknown
  options: SelectOption[]
  onChange: (value: unknown) => void
}

export function FieldInput({ field, value, options, onChange }: FieldInputProps) {
  const labelText = field.required ? field.label : `${field.label} (opcional)`
  const isRequired = field.required ? ' *' : ''

  if (field.type === 'textarea') {
    return (
      <label className="field" htmlFor={field.key}>
        <span>{labelText}{isRequired}</span>
        <textarea {...{ id: field.key, required: field.required, placeholder: field.placeholder ?? labelText }} value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />
      </label>
    )
  }

  if (field.type === 'select') {
    return (
      <label className="field" htmlFor={field.key}>
        <span>{labelText}{isRequired}</span>
        <select {...{ id: field.key, required: field.required, placeholder: field.placeholder ?? labelText }} value={String(value ?? '')} onChange={(event) => onChange(event.target.value)}>
          <option value="">Selecciona una opción</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  if (field.type === 'checkbox') {
    return (
      <label className="field toggle-field" htmlFor={field.key}>
        <input
          id={field.key}
          type="checkbox"
          className="toggle-checkbox"
          checked={normalizeBoolean(value)}
          onChange={(event) => onChange(event.target.checked)}
        />
        {/* Va inmediatamente después del input: los selectores de hermano
            adyacente (.toggle-checkbox + .toggle-slider) dependen de ello */}
        <span className="toggle-slider" aria-checked={normalizeBoolean(value)} role="switch"></span>
        <span>{labelText}{isRequired}</span>
      </label>
    )
  }

  if (field.type === 'date') {
    return (
      <label className="field" htmlFor={field.key}>
        <span>{labelText}{isRequired}</span>
        <input {...{ id: field.key, required: field.required, placeholder: field.placeholder ?? labelText }} type="date" value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />
      </label>
    )
  }

  if (field.type === 'number') {
    return (
      <label className="field" htmlFor={field.key}>
        <span>{labelText}{isRequired}</span>
        <input {...{ id: field.key, required: field.required, placeholder: field.placeholder ?? labelText }} type="number" value={String(value ?? '')} onChange={(event) => onChange(event.target.value)} />
      </label>
    )
  }

  return (
    <label className="field" htmlFor={field.key}>
      <span>{labelText}{isRequired}</span>
      <input
        {...{ id: field.key, required: field.required, placeholder: field.placeholder ?? labelText }}
        type={field.type === 'password' ? 'password' : 'text'}
        list={field.suggestions ? `datalist-${field.key}` : undefined}
        value={String(value ?? '')}
        onChange={(event) => onChange(event.target.value)}
      />
      {field.suggestions && (
        <datalist id={`datalist-${field.key}`}>
          {field.suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </label>
  )
}
