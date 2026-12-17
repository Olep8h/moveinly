import { useId } from 'react'
import { Check } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { noticeText } from '../components/noticeText'
import { useEditor } from '../state/EditorStoreProvider'
import { useDivideGuide } from './useDivideGuide'
import type { Notice } from '../state/types'

/** Notices the panel itself says, in fewer words and with the button that helps. */
const SAID_HERE: ReadonlySet<Notice | null> = new Set<Notice | null>([
  'room-divided',
  'wall-stops-short',
])

/**
 * "Divide it with walls", at the bottom of the plan in place of the hint line (one voice at a
 * time: the last notice is said here too): what to do now, the rooms the flat should have, ticked
 * off as they get their names, and the wall tool.
 */
export function DivideGuide() {
  const titleId = useId()
  const textId = useId()
  const notice = useEditor((state) => state.notice)
  const guide = useDivideGuide()
  if (guide === null) return null
  return (
    <section
      aria-labelledby={titleId}
      data-testid="divide-guide"
      className="bg-card motion-safe:animate-screen-in absolute bottom-4 left-1/2 flex w-max max-w-[min(36rem,calc(100%-38rem))] -translate-x-1/2 flex-col gap-2.5 rounded-xl border px-4 py-3 text-sm shadow-md @max-[64rem]/workspace:right-4 @max-[64rem]/workspace:left-auto @max-[64rem]/workspace:max-w-[calc(100%-20rem)] @max-[64rem]/workspace:translate-x-0"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id={titleId} className="font-semibold">
          {m.divide_title()}
        </h2>
        <div className="flex gap-1.5">
          {guide.canExtend && (
            <Button size="sm" onClick={guide.extend}>
              {m.divide_extend()}
            </Button>
          )}
          {!guide.isDrawing && !guide.isAll && !guide.canExtend && (
            <Button size="sm" variant="secondary" onClick={guide.drawWall}>
              {m.divide_wall()}
            </Button>
          )}
          <Button
            size="sm"
            variant={guide.isAll ? 'default' : 'ghost'}
            onClick={guide.close}
          >
            {m.divide_done()}
          </Button>
        </div>
      </div>
      <p
        id={textId}
        role="status"
        className="text-muted-foreground text-pretty"
      >
        {(SAID_HERE.has(notice) ? null : noticeText(notice)) ?? guide.text}
      </p>
      <ul aria-label={m.divide_rooms()} className="flex flex-wrap gap-1.5">
        {guide.list.map((room) => {
          const isOff = room.isDone || !guide.canName
          return (
            <li key={room.name}>
              <button
                type="button"
                aria-disabled={isOff || undefined}
                aria-describedby={textId}
                aria-label={
                  room.isDone
                    ? m.divide_room_done({ room: room.name })
                    : undefined
                }
                onClick={() => {
                  if (!isOff) guide.name(room.name)
                }}
                className={cn(
                  'focus-visible:ring-ring flex min-h-7 items-center gap-1 rounded-full border px-2.5 text-xs outline-none focus-visible:ring-2 pointer-coarse:min-h-9',
                  room.isDone
                    ? 'bg-secondary text-secondary-foreground border-transparent'
                    : guide.canName
                      ? 'border-primary/50 hover:bg-accent'
                      : 'text-muted-foreground cursor-default border-dashed',
                )}
              >
                {room.isDone && <Check aria-hidden="true" className="size-3" />}
                {room.name}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
