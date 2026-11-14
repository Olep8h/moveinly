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
  isOnPlan,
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

/**
 * An item after a change of size. The cut of an L-shaped item keeps its share of the item,
 * so a corner sofa made narrower stays a corner sofa, and the cut always fits. The share is taken
 * from `before`: during a drag that is the item the drag began with, so going there and back
 * gives the same cut again. Cuts come out in whole centimetres.
 */
function withFittingCut(before: Item, after: Item): Item {
  const { shape } = before
  if (shape.kind !== 'l' || after.shape.kind !== 'l') return after
  const scaled = (cut: number, from: number, to: number) =>
    to === from
      ? cut
      : Math.min(to - 1, Math.max(1, Math.round((cut * to) / from / 10) * 10))
  return {
    ...after,
    shape: {
      ...after.shape,
      cutWidth: scaled(shape.cutWidth, before.width, after.width),
      cutDepth: scaled(shape.cutDepth, before.depth, after.depth),
    },
  }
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
    doorBlockedItemIds: new Set<string>(),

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
        plan: updateItem(state.plan, itemId, (item) => {
          const moved = roundPoint({ x: item.x + delta.x, y: item.y + delta.y })
          return isOnPlan(moved) ? { ...item, ...moved } : item
        }),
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
        next.elevation + next.height <= plan.ceilingHeight
      if (!isValid) return false
      set({
        plan: updateItem(plan, itemId, () => withFittingCut(item, next)),
      })
      return true
    },

    setItemFootprint: (itemId, footprint, reference) => {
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
        )
      if (!isValid) return false
      set({
        plan: updateItem(plan, itemId, (item) =>
          item.x === x &&
          item.y === y &&
          item.width === width &&
          item.depth === depth
            ? item
            : withFittingCut(reference ?? item, {
                ...item,
                x,
                y,
                width,
                depth,
              }),
        ),
      })
      return true
    },

    setItemShape: (itemId, kind) =>
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => {
          if (item.shape.kind === kind) return item
          if (kind !== 'l') return { ...item, shape: { kind } }
          // A corner piece starts with a cut of about half the item, in whole centimetres.
          const half = (size: number) =>
            Math.min(size - 1, Math.max(1, Math.round(size / 20) * 10))
          return {
            ...item,
            shape: {
              kind,
              cutWidth: half(item.width),
              cutDepth: half(item.depth),
              cutSide: 'right',
            },
          }
        }),
      })),

    setItemCut: (itemId, cut) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item || item.shape.kind !== 'l') return false
      const shape = { ...item.shape, ...cut }
      const isValid =
        Number.isInteger(shape.cutWidth) &&
        Number.isInteger(shape.cutDepth) &&
        shape.cutWidth > 0 &&
        shape.cutDepth > 0 &&
        shape.cutWidth < item.width &&
        shape.cutDepth < item.depth
      if (!isValid) return false
      set({ plan: updateItem(plan, itemId, () => ({ ...item, shape })) })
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
