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
  isFinitePoint,
  keptSelection,
  selected,
  updateItem,
  withPlacedItem,
} from './planEdits'
import { centreOf, panelInsets } from './viewSlice'
import type { Item } from '#/domain'
import type { PlanArea } from './planEdits'
import type { EditorState, GetState, ItemsSlice, SetState } from './types'

const MAX_ITEM_NAME_LENGTH = 80

/** An L-shaped item must stay larger than the notch cut from it, or it is not a shape any more. */
function cutFits(item: Pick<Item, 'shape' | 'width' | 'depth'>): boolean {
  const { shape } = item
  return (
    shape.kind !== 'l' ||
    (shape.cutWidth < item.width && shape.cutDepth < item.depth)
  )
}

/**
 * The part of the view that no panel covers, in plan millimetres: where a new item should land
 * so that the user sees it. Undefined before the canvas has been laid out.
 */
function openViewArea(state: EditorState): PlanArea | undefined {
  const { canvasSize, viewport } = state
  if (!canvasSize) return undefined
  const insets = panelInsets(canvasSize)
  const toPlanX = (px: number) => (px - viewport.offsetX) / viewport.scale
  const toPlanY = (px: number) => (px - viewport.offsetY) / viewport.scale
  return {
    minX: toPlanX(insets.left),
    maxX: toPlanX(canvasSize.width - insets.right),
    minY: toPlanY(insets.top),
    maxY: toPlanY(canvasSize.height - insets.bottom),
  }
}

export function createItemsSlice(set: SetState, get: GetState): ItemsSlice {
  return {
    collidingItemIds: new Set<string>(),

    addItem: (template, at) => {
      const { canvasSize, viewport } = get()
      const centrePx = centreOf(canvasSize)
      const centre = snapToGrid(
        {
          x: (centrePx.x - viewport.offsetX) / viewport.scale,
          y: (centrePx.y - viewport.offsetY) / viewport.scale,
        },
        pickGridSteps(viewport.scale).minor,
      )
      const item = createItem({ ...template, ...(at ?? centre) })
      set((state) => ({
        // Dropped on the plan, the item goes where it was dropped, also onto other things.
        plan: at
          ? { ...state.plan, items: [...state.plan.items, item] }
          : withPlacedItem(state.plan, item, openViewArea(get())),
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

    moveItem: (itemId, delta) => {
      if (!isFinitePoint(delta)) return
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => ({
          ...item,
          ...roundPoint({ x: item.x + delta.x, y: item.y + delta.y }),
        })),
      }))
    },

    rotateItem: (itemId, deltaDegrees) => {
      if (!Number.isFinite(deltaDegrees)) return
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => ({
          ...item,
          rotation: normalizeRotation(item.rotation + deltaDegrees),
        })),
      }))
    },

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
        next.elevation + next.height <= plan.ceilingHeight &&
        cutFits(next)
      if (!isValid) return false
      set({ plan: updateItem(plan, itemId, () => next) })
      return true
    },

    setItemFootprint: (itemId, footprint) => {
      const { plan } = get()
      const { x, y, width, depth } = footprint
      const isValid =
        plan.items.some((item) => item.id === itemId) &&
        Number.isInteger(x) &&
        Number.isInteger(y) &&
        [width, depth].every(
          (value) =>
            Number.isInteger(value) &&
            value >= MIN_ITEM_SIZE_MM &&
            value <= MAX_ITEM_SIZE_MM,
        ) &&
        plan.items.every(
          (item) => item.id !== itemId || cutFits({ ...item, width, depth }),
        )
      if (!isValid) return false
      set({
        plan: updateItem(plan, itemId, (item) =>
          item.x === x &&
          item.y === y &&
          item.width === width &&
          item.depth === depth
            ? item
            : { ...item, x, y, width, depth },
        ),
      })
      return true
    },

    setItemColor: (itemId, color) => {
      const { plan } = get()
      if (
        !/^#[0-9a-f]{6}$/i.test(color) ||
        !plan.items.some((item) => item.id === itemId)
      )
        return false
      set({
        plan: updateItem(plan, itemId, (item) => ({
          ...item,
          color: color.toLowerCase(),
        })),
      })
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
