import {
  boundingBox,
  createId,
  createStructure,
  itemPolygon,
  normalizeRotation,
  roundPoint,
} from '#/domain'
import {
  DEFAULT_COLUMN_SIZE_MM,
  MAX_ITEM_SIZE_MM,
  MIN_ITEM_SIZE_MM,
} from './constants'
import {
  isFinitePoint,
  isOnPlan,
  isSameValue,
  keptSelection,
  selected,
} from './planEdits'
import type { PlanDocument, Structure } from '#/domain'
import type { GetState, SetState, StructuresSlice } from './types'

/** How far from a column its copy is put, edge to edge. */
const COLUMN_COPY_GAP_MM = 1000

/** Returns a plan with one structure replaced, or the same plan when it does not exist or did not change. */
function updateStructure(
  plan: PlanDocument,
  structureId: string,
  update: (structure: Structure) => Structure,
): PlanDocument {
  const structure = plan.structures.find((entry) => entry.id === structureId)
  if (!structure) return plan
  const updated = update(structure)
  if (updated === structure || isSameValue(updated, structure)) return plan
  return {
    ...plan,
    structures: plan.structures.map((entry) =>
      entry === structure ? updated : entry,
    ),
  }
}

/** Columns: parts of the building that stand in a room. */
export function createStructuresSlice(
  set: SetState,
  get: GetState,
): StructuresSlice {
  return {
    addStructure: (at) => {
      const structure = createStructure({
        ...at,
        width: DEFAULT_COLUMN_SIZE_MM,
        depth: DEFAULT_COLUMN_SIZE_MM,
      })
      set((state) => ({
        plan: {
          ...state.plan,
          structures: [...state.plan.structures, structure],
        },
        ...selected({ kind: 'structure', id: structure.id }),
        tool: 'select',
      }))
      return structure.id
    },

    moveStructure: (structureId, delta) => {
      if (!isFinitePoint(delta)) return
      set((state) => ({
        plan: updateStructure(state.plan, structureId, (structure) => {
          const moved = roundPoint({
            x: structure.x + delta.x,
            y: structure.y + delta.y,
          })
          return isOnPlan(moved) ? { ...structure, ...moved } : structure
        }),
      }))
    },

    setStructureSize: (structureId, size) => {
      const { plan } = get()
      const structure = plan.structures.find(
        (entry) => entry.id === structureId,
      )
      if (!structure) return false
      const next = { ...structure, ...size }
      const isValid = [next.width, next.depth].every(
        (value) =>
          Number.isInteger(value) &&
          value >= MIN_ITEM_SIZE_MM &&
          value <= MAX_ITEM_SIZE_MM,
      )
      if (!isValid) return false
      set({ plan: updateStructure(plan, structureId, () => next) })
      return true
    },

    setStructureFootprint: (structureId, footprint) => {
      const { plan } = get()
      const { x, y, width, depth } = footprint
      const isValid =
        plan.structures.some((entry) => entry.id === structureId) &&
        Number.isInteger(x) &&
        Number.isInteger(y) &&
        isOnPlan({ x, y }) &&
        [width, depth].every(
          (value) =>
            Number.isInteger(value) &&
            value >= MIN_ITEM_SIZE_MM &&
            value <= MAX_ITEM_SIZE_MM,
        )
      if (!isValid) return false
      set({
        plan: updateStructure(plan, structureId, (structure) => ({
          ...structure,
          x,
          y,
          width,
          depth,
        })),
      })
      return true
    },

    duplicateStructure: (structureId) => {
      const original = get().plan.structures.find(
        (entry) => entry.id === structureId,
      )
      if (!original) return null
      const box = boundingBox(itemPolygon(original))
      // Columns often stand in a row: the copy goes one column and one metre along,
      // and further still while another column already stands there.
      const step =
        (box ? box.maxX - box.minX : original.width) + COLUMN_COPY_GAP_MM
      const { structures } = get().plan
      let x = Math.round(original.x + step)
      while (
        structures.some((entry) => entry.x === x && entry.y === original.y)
      )
        x = Math.round(x + step)
      if (!isOnPlan({ x, y: original.y })) return null
      // A copy is a new thing: it does not take the lock of the original.
      const { locked: _lock, ...loose } = original
      const copy = { ...loose, id: createId(), x }
      set((state) => ({
        plan: {
          ...state.plan,
          structures: [...state.plan.structures, copy],
        },
        ...selected({ kind: 'structure', id: copy.id }),
      }))
      return copy.id
    },

    setStructureRotation: (structureId, degrees) => {
      if (!Number.isFinite(degrees)) return false
      const { plan } = get()
      if (!plan.structures.some((entry) => entry.id === structureId))
        return false
      set({
        plan: updateStructure(plan, structureId, (structure) => ({
          ...structure,
          rotation: normalizeRotation(degrees),
        })),
      })
      return true
    },

    setStructureShape: (structureId, kind) =>
      set((state) => ({
        plan: updateStructure(state.plan, structureId, (structure) => ({
          ...structure,
          shape: { kind },
        })),
      })),

    deleteStructure: (structureId) =>
      set((state) => {
        const plan = {
          ...state.plan,
          structures: state.plan.structures.filter(
            (entry) => entry.id !== structureId,
          ),
        }
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
