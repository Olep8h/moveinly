import { EMPTY_CALIBRATION, EMPTY_TAPE } from './constants'
import { selected, selectionExists } from './planEdits'
import type { GetState, Selection, SetState, ToolsSlice } from './types'

export function createToolsSlice(set: SetState, get: GetState): ToolsSlice {
  return {
    tool: 'select',
    selection: null,
    notice: null,
    selectedRoomId: null,

    setTool: (tool) =>
      set((state) => {
        // Choosing the active tool again must not throw away what is being drawn.
        if (tool === state.tool) return state
        // There is nothing to calibrate without a plan image.
        if (tool === 'calibrate' && !state.plan.underlay) return state
        return {
          tool,
          draftRect: null,
          draftPolygon: null,
          draftWall: null,
          draftOpening: null,
          notice: null,
          calibration: tool === 'calibrate' ? EMPTY_CALIBRATION : null,
          tape: tool === 'tape' ? EMPTY_TAPE : null,
          hoverPoint: null,
          lengthEntry: null,
          // A drawing tool starts from a clean canvas: no handles of a selection in the way.
          ...selected(tool === 'select' ? state.selection : null),
        }
      }),

    clearDraft: () =>
      set((state) => ({
        draftRect: null,
        draftPolygon: null,
        draftWall: null,
        draftOpening: null,
        calibration: state.calibration ? EMPTY_CALIBRATION : null,
        tape: state.tape ? EMPTY_TAPE : null,
        lengthEntry: null,
      })),

    select: (selection) => {
      const { plan, tool } = get()
      if (selection !== null && !selectionExists(plan, selection)) return
      set({
        ...selected(selection),
        notice: null,
        highlightedEdge: null,
        hoveredWall: null,
        // Picking something (from a list, say) while a drawing tool is active ends the drawing.
        ...(selection !== null && tool !== 'select'
          ? {
              tool: 'select' as const,
              draftRect: null,
              draftPolygon: null,
              draftWall: null,
              draftOpening: null,
              calibration: null,
              tape: null,
              hoverPoint: null,
              lengthEntry: null,
            }
          : {}),
      })
    },

    selectNext: (direction) => {
      const { plan, selection, select } = get()
      const all: Selection[] = [
        ...plan.rooms.map((room) => ({ kind: 'room' as const, id: room.id })),
        ...plan.walls.map((wall) => ({ kind: 'wall' as const, id: wall.id })),
        ...plan.structures.map((structure) => ({
          kind: 'structure' as const,
          id: structure.id,
        })),
        ...plan.openings.map((opening) => ({
          kind: 'opening' as const,
          id: opening.id,
        })),
        ...plan.items.map((item) => ({ kind: 'item' as const, id: item.id })),
      ]
      if (all.length === 0) return
      const current = all.findIndex(
        (entry) => entry.kind === selection?.kind && entry.id === selection.id,
      )
      // From nothing, forward starts at the first thing and backward at the last.
      const start = current === -1 && direction === -1 ? 0 : current
      select(all[(start + direction + all.length) % all.length])
    },

    selectRoom: (roomId) =>
      get().select(roomId === null ? null : { kind: 'room', id: roomId }),

    deleteSelection: () => {
      const { selection, deleteRoom, deleteWall, deleteOpening } = get()
      if (selection?.kind === 'room') deleteRoom(selection.id)
      else if (selection?.kind === 'wall') deleteWall(selection.id)
      else if (selection?.kind === 'opening') deleteOpening(selection.id)
      else if (selection?.kind === 'item') get().deleteItem(selection.id)
      else if (selection?.kind === 'structure')
        get().deleteStructure(selection.id)
    },

    duplicateSelection: () => {
      const { selection } = get()
      if (selection?.kind === 'item') return get().duplicateItem(selection.id)
      if (selection?.kind === 'structure')
        return get().duplicateStructure(selection.id)
      if (selection?.kind === 'opening')
        return get().duplicateOpening(selection.id)
      return null
    },

    rotateSelection: (deltaDegrees) => {
      const { selection, plan } = get()
      if (selection?.kind === 'item') {
        get().rotateItem(selection.id, deltaDegrees)
        return true
      }
      if (selection?.kind !== 'structure') return false
      const column = plan.structures.find((entry) => entry.id === selection.id)
      if (!column) return false
      get().setStructureRotation(column.id, column.rotation + deltaDegrees)
      return true
    },
  }
}
