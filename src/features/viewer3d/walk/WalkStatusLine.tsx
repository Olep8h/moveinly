import { m } from '#/paraglide/messages'
import { roomName, roomText, stopText } from './walkMessages'
import type { WalkStatus } from './useWalk'

/**
 * The line over the model while walking: where one is, then why the last walk stopped short. It is
 * a status, so a screen reader hears the room change and the reason.
 */
export function WalkStatusLine(props: { status: WalkStatus }) {
  const { room, stop } = props.status
  const text = [
    room ? roomText(roomName(room)) : null,
    stop ? stopText(stop) : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <p
        role="status"
        data-testid="walk-status"
        className="bg-card absolute top-4 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm empty:hidden"
      >
        {text}
      </p>
      <p className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 hidden max-w-[min(36rem,calc(100%-44rem))] -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm xl:block">
        {m.view3d_walk_hint()}
      </p>
    </>
  )
}
