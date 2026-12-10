import type { SelectOption } from './types'
import { guessOptionLabel, guessOptionValue } from './helpers'

export type MemberRecord = Record<string, unknown>

type CascadingMemberSelectProps = {
  id: string
  label: string
  required?: boolean
  memberValue: unknown
  communityValue: unknown
  communityOptions: SelectOption[]
  memberRecords: MemberRecord[]
  onCommunityChange: (value: string) => void
  onMemberChange: (value: string) => void
  showCommunity?: boolean
}

function memberId(member: MemberRecord): string {
  return String(member.id_miembro ?? member.id ?? '')
}

function memberCommunityId(member: MemberRecord): string {
  return String(member.id_comunidad ?? member.comunidad_id ?? member.comunidadId ?? '')
}

function memberOptions(memberRecords: MemberRecord[], communityValue: unknown): SelectOption[] {
  const communityId = String(communityValue ?? '')
  if (!communityId) return []

  return memberRecords
    .filter((member) => memberCommunityId(member) === communityId)
    .map((member) => ({ value: guessOptionValue(member), label: guessOptionLabel(member) }))
}

export function CascadingMemberSelect({
  id,
  label,
  required = false,
  memberValue,
  communityValue,
  communityOptions,
  memberRecords,
  onCommunityChange,
  onMemberChange,
  showCommunity = true,
}: CascadingMemberSelectProps) {
  const communityId = String(communityValue ?? '')
  const selectedMember = memberRecords.find((member) => memberId(member) === String(memberValue ?? ''))
  const resolvedCommunityId = communityId || (selectedMember ? memberCommunityId(selectedMember) : '')
  const options = memberOptions(memberRecords, resolvedCommunityId)
  const labelText = required ? `${label} *` : label

  return (
    <>
      {showCommunity ? (
        <label className="field" htmlFor={`${id}-comunidad`}>
          <span>Comunidad{required ? ' *' : ''}</span>
          <select
            id={`${id}-comunidad`}
            required={required}
            value={resolvedCommunityId}
            onChange={(event) => onCommunityChange(event.target.value)}
          >
            <option value="">Selecciona una comunidad</option>
            {communityOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="field" htmlFor={id}>
        <span>{labelText}</span>
        <select
          id={id}
          required={required}
          value={String(memberValue ?? '')}
          disabled={!resolvedCommunityId}
          onChange={(event) => onMemberChange(event.target.value)}
        >
          <option value="">{resolvedCommunityId ? 'Selecciona un miembro' : 'Primero selecciona una comunidad'}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>
    </>
  )
}
