import { useState } from 'react'
import { doorAt } from './draftDoors'
import type { PointerEvent, RefObject } from 'react'
import type { Point } from '#/domain'
import type { DraftDoor } from './draftDoors'

/** How near a door a press counts for it, in pixels of the screen: half of a 44 px target for a finger. */
const REACH_PX = { mouse: 12, touch: 22 }

/**
 * Pressing a door on the figure: which one a press or the mouse over it means, always the nearest.
 * `doors` is empty while none can be turned. Browser only.
 */
export function useDoorTurning(
  svg: RefObject<SVGSVGElement | null>,
  doors: readonly DraftDoor[],
  /** Pixels of the sheet in one of the screen. */
  pixel: number,
  toSheet: (clientX: number, clientY: number) => Point | null,
  onTurn: (index: number) => void,
) {
  const [hovered, setHovered] = useState<number | null>(null)
  const find = (client: Point, pointerType: string) => {
    if (doors.length === 0) return null
    const at = toSheet(client.x, client.y)
    const reach = pointerType === 'mouse' ? REACH_PX.mouse : REACH_PX.touch
    return at && doorAt(doors, at, reach * pixel)
  }
  return {
    hovered: doors.some((door) => door.index === hovered) ? hovered : null,
    tap: (client: Point, pointerType: string) => {
      const door = find(client, pointerType)
      if (!door) return
      onTurn(door.index)
      // The keyboard goes on from the door that was pressed.
      svg.current
        ?.querySelector<SVGGElement>(`[data-door="${door.index}"]`)
        ?.focus({ preventScroll: true })
    },
    hover: (event: PointerEvent<SVGSVGElement>) => {
      if (event.pointerType !== 'mouse') return
      const at = { x: event.clientX, y: event.clientY }
      setHovered(
        event.buttons === 0 ? (find(at, 'mouse')?.index ?? null) : null,
      )
    },
    leave: () => setHovered(null),
  }
}
