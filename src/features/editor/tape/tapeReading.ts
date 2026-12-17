// What the tape measure shows now: its two ends, the length, and what it reaches. Pure.
import { tapeTargets, vec } from '#/domain'
import type { PlanDocument, Point, TapeTarget } from '#/domain'
import type { TapeState } from '../state/types'

export interface TapeReading {
  a: Point
  b: Point
  distance: number
  /** False while the second end still follows the pointer. */
  isDone: boolean
  /** Measured from a piece: its name and what it is measured to. */
  between: { from: string; to: Pick<TapeTarget, 'kind' | 'name'> } | null
}

export function tapeReading(
  plan: PlanDocument,
  tape: TapeState | null,
): TapeReading | null {
  if (tape === null) return null
  if (tape.from) {
    const { itemId, index } = tape.from
    const item = plan.items.find((entry) => entry.id === itemId)
    const targets = tapeTargets(plan, itemId)
    // The plan may have changed under it (Undo): the last target still there.
    const target = targets.at(Math.min(index, targets.length - 1))
    if (!item || !target) return null
    const { a, b, distance, kind, name } = target
    return {
      a,
      b,
      distance,
      isDone: true,
      between: { from: item.name, to: { kind, name } },
    }
  }
  const end = tape.b ?? tape.cursor
  if (!tape.a || !end) return null
  return {
    a: tape.a,
    b: end,
    distance: vec.distance(tape.a, end),
    isDone: tape.b !== null,
    between: null,
  }
}
