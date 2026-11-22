import {
  createWall,
  reconcileOpenings,
  resizeWall,
  roundPoint,
  divideCheck,
  divideRoomAlongWall,
  wallCentreLength,
} from '#/domain'
import {
  MAX_EDGE_LENGTH_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from './constants'
import {
  isFinitePoint,
  isOnPlan,
  keptSelection,
  selected,
  updateWall,
} from './planEdits'
import type { GetState, SetState, WallsSlice } from './types'

/**
 * An end of a wall that lies this far beyond the side of the room is taken to be meant to end
 * on it: the thickness of an ordinary wall, which is how far off a wall is when it was started
 * on the outer edge of the room's wall.
 */
const AUTO_DIVIDE_PAST_MM = 150
/** A wall that stops this close to the room's walls gets a note that it does not divide the room. */
const NEAR_MISS_MM = 600

export function createWallsSlice(set: SetState, get: GetState): WallsSlice {
  return {
    draftWall: null,

    setDraftWall: (draftWall) => set({ draftWall }),

    addWall: (a, b, newRoomName, isExact) => {
      const wall = createWall({ a, b })
      if (wallCentreLength(wall) < MIN_WALL_LENGTH_MM) return null
      set((state) => ({
        plan: { ...state.plan, walls: [...state.plan.walls, wall] },
        ...selected({ kind: 'wall', id: wall.id }),
        tool: 'select',
        draftWall: null,
      }))
      // A wall from wall to wall makes two rooms of one. It is a step of its own: one undo
      // leaves the wall as a partition in the room it crossed.
      if (newRoomName !== undefined)
        get().divideIfAcross(wall.id, newRoomName, isExact)
      return wall.id
    },

    divideStateOf: (wallId) => {
      const check = divideCheck(get().plan, wallId)
      return check.kind === 'no' ? check.reason : check.kind
    },

    divideIfAcross: (wallId, newRoomName, isExact = false) => {
      const check = divideCheck(get().plan, wallId)
      // Taken to be meant from wall to wall: a wall that reaches, or one whose ends were drawn
      // into the room's own wall. An end that stops short is the user's own: a gap may be meant.
      const isAcross =
        check.kind === 'ready' ||
        (!isExact &&
          check.kind === 'extend' &&
          check.short === 0 &&
          check.past <= AUTO_DIVIDE_PAST_MM)
      if (isAcross) {
        // A step of its own, also when a key that is still held made the wall reach (Enter in
        // the length field): one undo leaves the wall as it was made.
        get().endHistoryGroup()
        if (get().splitRoomAtWall(wallId, newRoomName)) {
          set({ notice: 'room-divided' })
          return true
        }
      }
      // Close, but not there: said, because a wall that almost divides a room looks as if it did.
      if (
        check.kind === 'extend' &&
        check.short <= NEAR_MISS_MM &&
        check.past <= AUTO_DIVIDE_PAST_MM
      )
        set({ notice: 'wall-stops-short' })
      return false
    },

    splitRoomAtWall: (wallId, newRoomName) => {
      const split = divideRoomAlongWall(get().plan, wallId, newRoomName)
      if (!split) return false
      set((state) => ({
        plan: split.plan,
        ...selected({ kind: 'room', id: split.newRoomId }),
        roomsCreated: state.roomsCreated + 1,
      }))
      // Refused when the room, or something in its walls, is locked.
      return get().plan === split.plan
    },

    moveWall: (wallId, delta) =>
      set((state) => ({
        plan: updateWall(state.plan, wallId, (wall) =>
          isFinitePoint(delta) &&
          isOnPlan({ x: wall.a.x + delta.x, y: wall.a.y + delta.y }) &&
          isOnPlan({ x: wall.b.x + delta.x, y: wall.b.y + delta.y })
            ? {
                ...wall,
                a: roundPoint({ x: wall.a.x + delta.x, y: wall.a.y + delta.y }),
                b: roundPoint({ x: wall.b.x + delta.x, y: wall.b.y + delta.y }),
              }
            : wall,
        ),
      })),

    moveWallEnd: (wallId, end, position) =>
      set((state) => {
        const plan = updateWall(state.plan, wallId, (wall) => {
          if (!isFinitePoint(position)) return wall
          const moved = { ...wall, [end]: roundPoint(position) }
          // An end dragged onto the other one would leave no wall.
          return wallCentreLength(moved) < MIN_WALL_LENGTH_MM ? wall : moved
        })
        // The wall must stay long enough for its doors and windows.
        const fitted = reconcileOpenings(plan, state.plan)
        return fitted ? { plan: fitted } : state
      }),

    setWallLength: (wallId, lengthMm) => {
      if (!(lengthMm >= MIN_WALL_LENGTH_MM && lengthMm <= MAX_EDGE_LENGTH_MM))
        return false
      const { plan } = get()
      if (!plan.walls.some((wall) => wall.id === wallId)) return false
      const fitted = reconcileOpenings(
        updateWall(plan, wallId, (wall) => resizeWall(wall, lengthMm)),
      )
      if (!fitted) return false
      set({ plan: fitted })
      return true
    },

    setWallThickness: (wallId, thicknessMm) => {
      if (
        !Number.isInteger(thicknessMm) ||
        thicknessMm < MIN_WALL_THICKNESS_MM ||
        thicknessMm > MAX_WALL_THICKNESS_MM
      )
        return false
      const { plan } = get()
      if (!plan.walls.some((wall) => wall.id === wallId)) return false
      set({
        plan: updateWall(plan, wallId, (wall) => ({
          ...wall,
          thickness: thicknessMm,
        })),
      })
      return true
    },

    deleteWall: (wallId) =>
      set((state) => {
        const plan = {
          ...state.plan,
          walls: state.plan.walls.filter((wall) => wall.id !== wallId),
          // Openings hosted on the wall go with it.
          openings: state.plan.openings.filter(
            (opening) =>
              !(opening.host.kind === 'wall' && opening.host.wallId === wallId),
          ),
        }
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
