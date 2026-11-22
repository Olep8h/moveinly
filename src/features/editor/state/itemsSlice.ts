import {
  boundingBox,
  createId,
  createItem,
  itemPolygon,
  moveWithRiders,
  normalizeRotation,
  rotateWithRiders,
  roundPoint,
  settleStacking,
  snapToGrid,
  supportUnder,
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
import type { Item, PlanDocument } from '#/domain'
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
  const scaled = (cut: number, from: number, to: number) =>
    to === from
      ? cut
      : Math.min(to - 1, Math.max(1, Math.round((cut * to) / from / 10) * 10))
  // What is under the item and its seat never reach above the item itself.
  const fitted = { ...after }
  if (
    fitted.clearanceUnder !== undefined &&
    fitted.clearanceUnder >= fitted.height
  )
    fitted.clearanceUnder = Math.max(0, fitted.height - 50)
  if (fitted.seatHeight !== undefined && fitted.seatHeight > fitted.height)
    fitted.seatHeight = fitted.height
  if (shape.kind === 'l' && fitted.shape.kind === 'l')
    return {
      ...fitted,
      shape: {
        ...fitted.shape,
        cutWidth: scaled(shape.cutWidth, before.width, fitted.width),
        cutDepth: scaled(shape.cutDepth, before.depth, fitted.depth),
      },
    }
  if (shape.kind === 'u' && fitted.shape.kind === 'u')
    return {
      ...fitted,
      shape: {
        ...fitted.shape,
        // Two arms and a notch between them: an arm is less than half the width.
        armWidth: Math.min(
          Math.ceil(fitted.width / 2) - 1,
          scaled(shape.armWidth, before.width, fitted.width),
        ),
        seatDepth: scaled(shape.seatDepth, before.depth, fitted.depth),
      },
    }
  return fitted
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

/** The plan with an item turned by an angle; what stands on it turns with it. */
function turned(
  plan: PlanDocument,
  itemId: string,
  deltaDegrees: number,
  origin?: PlanDocument,
): PlanDocument {
  return deltaDegrees === 0 && !origin
    ? plan
    : settleStacking(rotateWithRiders(plan, itemId, deltaDegrees, origin))
}

export function createItemsSlice(set: SetState, get: GetState): ItemsSlice {
  return {
    collidingItemIds: new Set<string>(),
    doorBlockedItemIds: new Set<string>(),
    windowBlockedItemIds: new Set<string>(),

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
        // Dropped on the plan, the item goes where it was dropped, also onto other things:
        // a table lamp dropped on a table stands on it (see `settleStacking`).
        plan: settleStacking(
          at
            ? { ...state.plan, items: [...state.plan.items, item] }
            : withPlacedItem(state.plan, item, openViewArea(get())),
          { placed: item.id },
        ),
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
      // The copy goes beside the original: what the original stands on is not under it there.
      // Nor does it take the lock of the original: a copy is a new thing, to be put in its place.
      const { standsOn, locked: _lock, ...loose } = original
      const copy = {
        ...loose,
        elevation: standsOn === undefined ? original.elevation : 0,
        id: createId(),
        x: Math.round(original.x + shift),
      }
      set((state) => ({
        plan: settleStacking(withPlacedItem(state.plan, copy), {
          placed: copy.id,
        }),
        ...selected({ kind: 'item', id: copy.id }),
      }))
      return copy.id
    },

    moveItem: (itemId, delta) => {
      if (!isFinitePoint(delta)) return
      set((state) => {
        const item = state.plan.items.find((entry) => entry.id === itemId)
        if (!item) return state
        const moved = roundPoint({ x: item.x + delta.x, y: item.y + delta.y })
        if (!isOnPlan(moved) || (moved.x === item.x && moved.y === item.y))
          return state
        // What stands on the item goes with it; the item itself comes down from what it is
        // dragged off, and a table lamp goes up onto what it is dragged over.
        return {
          plan: settleStacking(
            moveWithRiders(state.plan, itemId, {
              x: moved.x - item.x,
              y: moved.y - item.y,
            }),
            { placed: itemId },
          ),
        }
      })
    },

    rotateItem: (itemId, deltaDegrees) => {
      if (!Number.isFinite(deltaDegrees)) return
      set((state) => ({ plan: turned(state.plan, itemId, deltaDegrees) }))
    },

    setItemRotation: (itemId, degrees, origin) => {
      if (!Number.isFinite(degrees)) return false
      const { plan } = get()
      if (!plan.items.some((item) => item.id === itemId)) return false
      // Counted from the plan the gesture began with, when there is one: what stands on the
      // item is then turned once from where it was, not a little at every step of the drag.
      const from = origin?.items.find((entry) => entry.id === itemId)
      const item = from ?? plan.items.find((entry) => entry.id === itemId)
      if (item)
        set({
          plan: turned(
            plan,
            itemId,
            normalizeRotation(degrees) - item.rotation,
            from ? origin : undefined,
          ),
        })
      return true
    },

    setItemSize: (itemId, size) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item) return false
      const next = { ...item, ...size }
      // A height typed by hand is the user's own: the item no longer follows what it stood on.
      if (size.elevation !== undefined) delete next.standsOn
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
      // Said here, not left to the check on every change: a locked item that stands on another
      // may change its height above the floor with it, but not by hand.
      if (item.locked === true) {
        set({ notice: 'locked' })
        return false
      }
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
        plan: updateItem(
          plan,
          itemId,
          (item) =>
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
          // In the middle of a drag (there is a `reference`) what stands on the item stays linked
          // although the item may be too small under it for now: `settleItems` ends the drag.
          { keepLinks: reference !== undefined },
        ),
      })
      // False when the change was refused: the item is locked.
      return !get().plan.items.some(
        (item) => item.id === itemId && item.locked === true,
      )
    },

    settleItems: () => set((state) => ({ plan: settleStacking(state.plan) })),

    setItemShape: (itemId, kind) =>
      set((state) => ({
        plan: updateItem(state.plan, itemId, (item) => {
          if (item.shape.kind === kind) return item
          // A corner piece starts with a cut of about half the item, in whole centimetres.
          const half = (size: number) =>
            Math.min(size - 1, Math.max(1, Math.round(size / 20) * 10))
          if (kind === 'u')
            return {
              ...item,
              shape: {
                kind,
                // Arms of about a third of the width leave a notch of about a third.
                armWidth: Math.min(
                  Math.ceil(item.width / 2) - 1,
                  Math.max(1, Math.round((item.width * 0.3) / 10) * 10),
                ),
                seatDepth: half(item.depth),
              },
            }
          if (kind !== 'l') return { ...item, shape: { kind } }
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

    setItemArms: (itemId, arms) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item || item.shape.kind !== 'u') return false
      const shape = { ...item.shape, ...arms }
      const isValid =
        Number.isInteger(shape.armWidth) &&
        Number.isInteger(shape.seatDepth) &&
        shape.armWidth > 0 &&
        shape.seatDepth > 0 &&
        shape.armWidth * 2 < item.width &&
        shape.seatDepth < item.depth
      if (!isValid) return false
      set({ plan: updateItem(plan, itemId, () => ({ ...item, shape })) })
      return true
    },

    setItemStacking: (itemId, stacking) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item) return false
      const { clearanceUnder, ignoreOverlap } = stacking
      if (
        clearanceUnder !== undefined &&
        !(
          Number.isInteger(clearanceUnder) &&
          clearanceUnder >= 0 &&
          clearanceUnder < item.height
        )
      )
        return false
      // Absent means "none" for both: the document does not carry zeros and falses around.
      const next = { ...item }
      if (clearanceUnder !== undefined) {
        if (clearanceUnder === 0) delete next.clearanceUnder
        else next.clearanceUnder = clearanceUnder
      }
      if (ignoreOverlap !== undefined) {
        if (ignoreOverlap) next.ignoreOverlap = true
        else delete next.ignoreOverlap
      }
      set({ plan: updateItem(plan, itemId, () => next) })
      return true
    },

    standItemOn: (itemId) => {
      const { plan } = get()
      const item = plan.items.find((candidate) => candidate.id === itemId)
      if (!item) return false
      const support = supportUnder(plan, item)
      if (!support) {
        set({ notice: 'nothing-under' })
        return false
      }
      // From now on it goes where that thing goes, and comes down when it is taken away.
      set({
        plan: updateItem(plan, itemId, (current) => ({
          ...current,
          standsOn: support.id,
          elevation: support.elevation + support.height,
        })),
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
        // What stood on the item comes down to the floor.
        const plan = settleStacking({
          ...state.plan,
          items: state.plan.items.filter((item) => item.id !== itemId),
        })
        return { plan, ...keptSelection(plan, state.selection) }
      }),
  }
}
