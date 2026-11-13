import {
  boundingBox,
  createId,
  createItem,
  itemPolygon,
  normalizeRotation,
  roundPoint,
  snapToGrid,
} from '#/domain'
import { pickGridSteps } from '../canvas/grid'
import {
  ITEM_PLACEMENT_GAP_MM,
  MAX_ITEM_SIZE_MM,
  MIN_ITEM_SIZE_MM,
} from './constants'
import {
  keptSelection,
  selected,
  updateItem,
  withPlacedItem,
} from './planEdits'
import { centreOf } from './viewSlice'
import type { GetState, ItemsSlice, SetState } from './types'

const MAX_ITEM_NAME_LENGTH = 80

export function createItemsSlice(set: SetState, get: GetState): ItemsSlice {
  return {
    collidingItemIds: new Set<string>(),

    addItem: (template) => {
      const { canvasSize, viewport } = get()
      const centrePx = centreOf(canvasSize)
      const centre = snapToGrid(
        {
          x: (centrePx.x - viewport.offsetX) / viewport.scale,
          y: (centrePx.y - viewport.offsetY) / viewport.scale,
        },
        pickGridSteps(viewport.scale).minor,
      )
      const item = createItem({ ...template, ...centre })
      set((state) => ({
        plan: withPlacedItem(state.plan, item),
        ...selected({ kind: 'item', id: item.id }),
        tool: 'select',
        draftRect: null,
        draftPolygon: null,
        draftWall: null,
        draftOpening: null,
        calibration: null,
      }))
      return item.id
    },

    duplicateItem: (itemId) => {
      const original = get().plan.items.find((item) => item.id === itemId)
      if (!original) return null
      const box = boundingBox(itemPolygon(original))
      const shift =
        (box ? box.maxX - box.minX : original.width) + ITEM_PLACEMENT_GAP_MM
      const copy = {
        ...original,
        id: createId(),
        x: Math.round(original.x + shift),
      }
      set((state) => ({
        plan: withPlacedItem(state.plan, copy),
        ...selected({ kind: 'item', id: copy.id }),
      }))
      return copy.id
    },

    moveItem: (itemId, delta) =>
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => ({
          ...item,
          ...roundPoint({ x: item.x + delta.x, y: item.y + delta.y }),
        })),
      })),

    rotateItem: (itemId, deltaDegrees) =>
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => ({
          ...item,
          rotation: normalizeRotation(item.rotation + deltaDegrees),
        })),
      })),

    setItemRotation: (itemId, degrees) => {
      if (!Number.isFinite(degrees)) return false
      const { plan } = get()
      if (!plan.items.some((item) => item.id === itemId)) return false
      set({
        plan: updateItem(plan, itemId, (item) => ({
          ...item,
          rotation: normalizeRotation(degrees),
        })),
      })
      return true
    },

    setItemSize: (itemId, size) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item) return false
      const next = { ...item, ...size }
      const isValid =
        [next.width, next.depth, next.height].every(
          (value) =>
            Number.isInteger(value) &&
            value >= MIN_ITEM_SIZE_MM &&
            value <= MAX_ITEM_SIZE_MM,
        ) &&
        Number.isInteger(next.elevation) &&
        next.elevation >= 0 &&
        // Nothing reaches above the ceiling.
        next.elevation + next.height <= plan.ceilingHeight
      if (!isValid) return false
      set({ plan: updateItem(plan, itemId, () => next) })
      return true
    },

    renameItem: (itemId, name) =>
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => ({
          ...item,
          name: name.trim().slice(0, MAX_ITEM_NAME_LENGTH),
        })),
      })),

    deleteItem: (itemId) =>
      set((state) => {
        const plan = {
          ...state.plan,
          items: state.plan.items.filter((item) => item.id !== itemId),
        }
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
