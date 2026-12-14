import { ByPointer } from '#/components/touch/ByPointer'
import { m } from '#/paraglide/messages'

/**
 * "Click a door to turn it", over the foot of the figure until the first turn. It takes no room of
 * its own, so nothing moves under the pointer when it goes, and lets presses through.
 */
export function TurnDoorHint() {
  return (
    <p className="motion-safe:animate-screen-in bg-foreground text-background pointer-events-none absolute bottom-2 left-1/2 w-max max-w-[calc(100%-1rem)] -translate-x-1/2 rounded-full px-3 py-1.5 text-center text-sm font-medium text-balance">
      <ByPointer
        touch={m.picture_turn_door_hint_touch()}
        other={m.picture_turn_door_hint()}
      />
    </p>
  )
}
