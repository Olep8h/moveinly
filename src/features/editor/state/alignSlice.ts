import {
  alignedWith,
  centredBetweenWalls,
  flushToWall,
  withWallOffset,
} from '#/domain'
import type { Item, PlanDocument, Point } from '#/domain'
import type { AlignCommand, AlignSlice, GetState, SetState } from './types'

/** Where the centre of the item goes for a command; null when it cannot be done. */
function targetOf(
  plan: PlanDocument,
  item: Item,
  command: AlignCommand,
): Point | null {
  switch (command.kind) {
    case 'centre':
      return centredBetweenWalls(plan, item, command.axis)
    case 'flush':
      return flushToWall(plan, item, command.side)
    case 'offset':
      return withWallOffset(plan, item, command.side, command.distance)
    case 'with': {
      const other = plan.items.find((entry) => entry.id === command.otherId)
      return other && other.id !== item.id
        ? alignedWith(item, other, command.mode)
        : null
    }
  }
}

/** Placing furniture by what is around it. */
export function createAlignSlice(set: SetState, get: GetState): AlignSlice {
  return {
    guides: [],
    snapPulse: null,
    setSnapPulse: (snapPulse) => {
      if (snapPulse === null && get().snapPulse === null) return
      set({ snapPulse })
    },
    setGuides: (guides) => {
      // Called on every step of a drag: nothing is set while there are no lines to change.
      if (guides.length === 0 && get().guides.length === 0) return
      set({ guides })
    },

    alignItem: (itemId, command) => {
      const { plan, moveItem } = get()
      const item = plan.items.find((entry) => entry.id === itemId)
      if (!item) return false
      const target = targetOf(plan, item, command)
      if (!target) {
        if (command.kind !== 'with') set({ notice: 'no-wall-there' })
        return false
      }
      // Already there: done, with nothing to undo.
      if (target.x === item.x && target.y === item.y) return true
      // Through the ordinary move: what stands on the item goes with it, and a lock holds.
      moveItem(itemId, { x: target.x - item.x, y: target.y - item.y })
      return get().plan !== plan
    },
  }
}
