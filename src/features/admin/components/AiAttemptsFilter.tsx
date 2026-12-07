import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { m } from '#/paraglide/messages'
import type { AccountOption } from '../aiAttemptsView'

/** Whose attempts the log shows; a change applies at once. */
export function AiAttemptsFilter(props: {
  owner: string | null
  options: readonly AccountOption[]
  onChange: (owner: string | null) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5 sm:w-72">
      <Label htmlFor={id}>{m.admin_attempts_account()}</Label>
      <NativeSelect
        id={id}
        selectClassName="bg-card"
        value={props.owner ?? ''}
        onChange={(event) =>
          props.onChange(
            event.currentTarget.value === '' ? null : event.currentTarget.value,
          )
        }
      >
        <option value="">{m.admin_attempts_all_accounts()}</option>
        {props.options.map((option) => (
          <option key={option.ownerId} value={option.ownerId}>
            {option.label}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}
