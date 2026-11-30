import { cn } from '#/lib/utils'
import { STATUS_FILL, STATUS_TEXT } from '../statusStyle'
import { StatusIcon } from './StatusIcon'
import type { CardStatus } from '../cardStatus'

/**
 * The product's width against the room the place has: the status's mark, the bar, and a tick
 * where the place ends. The status's words say the same; the bar is for the eye only.
 */
export function RoomBar({ status }: { status: CardStatus }) {
  if (status.bar === null) return null
  const { fill, limitAt } = status.bar
  return (
    <div aria-hidden="true" className="mt-1.5 flex items-center gap-2">
      <StatusIcon
        status={status.status}
        className={STATUS_TEXT[status.status]}
      />
      <div className="bg-accent relative h-1.5 flex-1 rounded-full">
        <div
          className={cn(
            'absolute inset-0 origin-left rounded-full',
            STATUS_FILL[status.status],
          )}
          style={{ transform: `scaleX(${fill})` }}
        />
        <div
          className="bg-foreground/60 absolute -top-[3px] h-3 w-px"
          style={{ left: `${limitAt * 100}%` }}
        />
      </div>
    </div>
  )
}
