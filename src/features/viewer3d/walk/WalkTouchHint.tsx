import { Footprints, Hand } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/**
 * How to walk with a finger, under the status line (the floor, which is tapped, stays free), the
 * first time in a visit (owner's review, 2026-12-13): shown only on a touch screen (`pointer: coarse`), until "Got it" or the first walk
 * made by a tap on the floor. Not in the way of the fingers: only its button takes them.
 */
export function WalkTouchHint(props: { onClose: () => void }) {
  return (
    <div
      role="note"
      data-testid="walk-touch-hint"
      className="bg-card pointer-coarse:flex pointer-events-none absolute top-16 left-1/2 hidden w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl border p-3 shadow-sm"
    >
      <ul className="flex flex-1 flex-col gap-1.5 text-sm">
        <li className="flex items-center gap-2">
          <Hand aria-hidden="true" className="size-4 shrink-0" />
          {m.view3d_walk_touch_look()}
        </li>
        <li className="flex items-center gap-2">
          <Footprints aria-hidden="true" className="size-4 shrink-0" />
          {m.view3d_walk_touch_go()}
        </li>
      </ul>
      <Button
        variant="secondary"
        size="sm"
        className="pointer-events-auto"
        onClick={props.onClose}
      >
        {m.view3d_walk_touch_close()}
      </Button>
    </div>
  )
}
