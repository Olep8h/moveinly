import { useId } from 'react'
import { Label } from '#/components/ui/label'
import { NativeSelect } from '#/components/ui/native-select'
import { m } from '#/paraglide/messages'
import { AI_REQUEST_FILTERS } from '#/server/aiAccess/limits'
import type { AiRequestFilter } from '#/server/aiAccess/limits'

const NAMES: Record<AiRequestFilter, () => string> = {
  waiting: m.admin_ai_state_waiting,
  approved: m.admin_ai_state_approved,
  all: m.admin_state_all,
}

/** Which requests the list shows; a change applies at once. */
export function AiRequestsFilter(props: {
  filter: AiRequestFilter
  onChange: (filter: AiRequestFilter) => void
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5 sm:w-48">
      <Label htmlFor={id}>{m.admin_filter_state()}</Label>
      <NativeSelect
        id={id}
        selectClassName="bg-card"
        value={props.filter}
        onChange={(event) =>
          props.onChange(
            AI_REQUEST_FILTERS.find(
              (filter) => filter === event.currentTarget.value,
            ) ?? 'waiting',
          )
        }
      >
        {AI_REQUEST_FILTERS.map((filter) => (
          <option key={filter} value={filter}>
            {NAMES[filter]()}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}
