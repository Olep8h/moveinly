import { useId } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ShowMode } from '../useDraftCheck'

const MODES: Array<{ mode: ShowMode; label: () => string }> = [
  { mode: 'picture', label: m.picture_show_picture },
  { mode: 'both', label: m.picture_show_both },
  { mode: 'draft', label: m.picture_show_draft },
]

/** Picture, both or draft: to compare the draft with the sheet. Native radios, so the arrows move. */
export function ShowSwitch(props: {
  value: ShowMode
  onChange: (mode: ShowMode) => void
}) {
  const name = useId()
  return (
    <fieldset className="flex items-center gap-2 text-sm">
      <legend className="text-muted-foreground float-left mr-2">
        {m.picture_show()}
      </legend>
      <div className="bg-background inline-flex rounded-lg border p-0.5">
        {MODES.map(({ mode, label }) => (
          <label
            key={mode}
            className={cn(
              'has-focus-visible:ring-ring cursor-pointer rounded-md px-2.5 py-1 has-focus-visible:ring-2',
              props.value === mode
                ? 'bg-card font-medium shadow-sm'
                : 'text-muted-foreground',
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={props.value === mode}
              onChange={() => props.onChange(mode)}
            />
            {label()}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
