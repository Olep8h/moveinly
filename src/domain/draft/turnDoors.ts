// Doors of a converted draft turned by the person on the Check step. A turn is counted per door of
// the draft (its place in `draft.openings`) and put on the plan after the conversion, so it works
// also where the draft names no room, and survives a conversion with another scale: "the other
// end" and "the other side" mean the same whichever of a wall's two faces the door was put on.
import { openingHostLine } from '../plan/openings'
import { roomsBeside } from './placeOpenings'
import type { FromDraftResult } from './fromDraft'
import type { Door, PlanDocument, Room } from '../plan/schema'

type Converted = Extract<FromDraftResult, { status: 'ok' }>

/** How many times each door was turned (0-3), by its place in the draft; a door never turned is not there. */
export type DoorTurns = Readonly<Record<number, number>>

/** A door has two ends for the hinges and two sides to open to. */
const STATES = 4

/** The turns after one more of the door at `index`. */
export function turnedOnce(turns: DoorTurns, index: number): DoorTurns {
  return { ...turns, [index]: ((turns[index] ?? 0) + 1) % STATES }
}

/**
 * The door after `turns` turns: the hinges at the other end, then the other side as well, then the
 * other side alone, then as it was. The hinges come first: a reading gets them wrong more often
 * than the room (docs/reviews/2026-12-06-plan-recognition-measure.md).
 */
export function turnDoor(door: Door, turns: number): Door {
  const at = turns % STATES
  const otherEnd = at === 1 || at === 2
  const otherSide = at === 2 || at === 3
  return {
    ...door,
    hinge: otherEnd ? (door.hinge === 'start' ? 'end' : 'start') : door.hinge,
    swing: otherSide ? (door.swing === 'left' ? 'right' : 'left') : door.swing,
  }
}

/**
 * The converted draft with the person's turns. A door they turned is theirs: it is no longer
 * guessed, and the warning that counts the guessed ones goes with the last of them.
 */
export function turnDoors(result: Converted, turns: DoorTurns): Converted {
  const turned = new Map(
    result.doors.flatMap(({ openingId, index }) =>
      index in turns ? [[openingId, turns[index]] as const] : [],
    ),
  )
  if (turned.size === 0) return result
  const doors = result.doors.map((door) =>
    turned.has(door.openingId) ? { ...door, guessed: false } : door,
  )
  const guessed = doors.filter((door) => door.guessed).length
  return {
    ...result,
    plan: {
      ...result.plan,
      openings: result.plan.openings.map((opening) => {
        const by = turned.get(opening.id)
        return by === undefined || opening.type !== 'door'
          ? opening
          : turnDoor(opening, by)
      }),
    },
    doors,
    warnings: result.warnings
      .filter((warning) => warning.code !== 'door-direction' || guessed > 0)
      .map((warning) =>
        warning.code === 'door-direction'
          ? { ...warning, count: guessed }
          : warning,
      ),
  }
}

/** The room a door opens into (or slides along), and the one behind it; null outside every room. */
export function doorSides(
  plan: PlanDocument,
  door: Door,
): { into: Room | null; from: Room | null } {
  const line = openingHostLine(plan, door.host)
  if (!line) return { into: null, from: null }
  const { left, right } = roomsBeside(plan, line, door)
  return door.swing === 'left'
    ? { into: left, from: right }
    : { into: right, from: left }
}
