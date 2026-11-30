import { X } from 'lucide-react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { FilterChip } from '../finderChoice'

/** The filters in use, one pill each; a pill takes its filter away. */
export function ActiveFilterChips(props: {
  chips: FilterChip[]
  onRemove: (id: string) => void
}) {
  if (props.chips.length === 0) return null
  return (
    <ul
      aria-label={m.catalogue_chips_label()}
      className="flex flex-wrap gap-1.5"
    >
      {props.chips.map((chip) => (
        <li key={chip.id}>
          <button
            type="button"
            aria-label={m.catalogue_chip_remove({ name: chip.label })}
            onClick={() => props.onRemove(chip.id)}
            className={cn(
              'focus-visible:ring-ring inline-flex items-center gap-1 rounded-full py-1 pr-2 pl-2.5 text-xs outline-none focus-visible:ring-2',
              chip.quiet
                ? 'bg-accent text-muted-foreground'
                : 'bg-secondary text-primary font-medium',
            )}
          >
            <span className="inline-block first-letter:uppercase">
              {chip.label}
            </span>
            <X className="size-3" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}
