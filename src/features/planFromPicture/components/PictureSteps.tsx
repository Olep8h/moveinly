import { Check } from 'lucide-react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

const NAMES = [
  m.picture_step_picture,
  m.picture_step_prepare,
  m.picture_step_read,
  m.picture_step_check,
]

/**
 * The four named steps of the guided page: done ones ticked, the current one named as such. On a
 * phone four columns, each name under its number, so the list never wraps (mobile audit, finding
 * 18); from 640 px one row.
 */
export function PictureSteps(props: { current: 1 | 2 | 3 | 4 }) {
  return (
    <nav aria-label={m.picture_steps_label()}>
      <ol className="grid grid-cols-4 gap-1 text-xs sm:flex sm:flex-wrap sm:items-center sm:gap-x-4 sm:gap-y-2 sm:text-sm">
        {NAMES.map((name, i) => {
          const number = i + 1
          const isDone = number < props.current
          const isCurrent = number === props.current
          return (
            <li
              key={number}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex min-w-0 flex-col items-center gap-1 text-center sm:flex-row sm:gap-2 sm:text-left',
                isCurrent
                  ? 'text-foreground font-medium'
                  : 'text-muted-foreground',
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 items-center justify-center rounded-full border text-xs tabular-nums',
                  isCurrent &&
                    'bg-primary text-primary-foreground border-primary',
                  isDone &&
                    'bg-secondary text-secondary-foreground border-transparent',
                )}
              >
                {isDone ? <Check className="size-3.5" /> : number}
              </span>
              <span>
                {name()}
                {isDone && (
                  <span className="sr-only"> {m.picture_step_done()}</span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
