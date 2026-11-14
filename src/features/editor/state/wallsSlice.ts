import {
  createWall,
  reconcileOpenings,
  resizeWall,
  roundPoint,
  splitRoomByWall,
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

export function createWallsSlice(set: SetState, get: GetState): WallsSlice {
  return {
    draftWall: null,

    setDraftWall: (draftWall) => set({ draftWall }),

    addWall: (a, b, newRoomName) => {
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
      if (
        newRoomName !== undefined &&
        get().splitRoomAtWall(wall.id, newRoomName)
      )
        set({ notice: 'room-divided' })
      return wall.id
    },

    canSplitRoomAt: (wallId) =>
      splitRoomByWall(get().plan, wallId, '') !== null,

    splitRoomAtWall: (wallId, newRoomName) => {
      const split = splitRoomByWall(get().plan, wallId, newRoomName)
      if (!split) return false
      set((state) => ({
        plan: split.plan,
        ...selected({ kind: 'room', id: split.newRoomId }),
        roomsCreated: state.roomsCreated + 1,
      }))
      return true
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
