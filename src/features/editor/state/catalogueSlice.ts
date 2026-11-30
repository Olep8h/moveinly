// Products from the catalogue on the plan (C4): the ghost of the product under the pointer, and
// choosing one, which may move the stand-in clear of what is in the way (`placementFor`).
import {
  MAX_PRODUCTS,
  boundingBox,
  footprintOutline,
  ghostOf,
  itemPolygon,
  mmToPx,
  placementFor,
} from '#/domain'
import { CATALOGUE, templateOf } from '../items/catalogue'
import { revealDelta } from './reveal'
import { panelInsets } from './viewSlice'
import type { Placement, PlanDocument, ProductBox } from '#/domain'
import type {
  CatalogueGhost,
  CatalogueSlice,
  EditorToast,
  GetState,
  ProductInput,
  SetState,
} from './types'

/** The product's box: the sides it states, the stand-in's own for a side it does not. */
function boxOf(
  item: { width: number; depth: number; height: number },
  product: ProductInput,
): ProductBox {
  return {
    width: product.width ?? item.width,
    depth: product.depth ?? item.depth,
    height: product.height ?? item.height,
  }
}

/** The ghost and its stand-in together, in plan millimetres; null for an unknown stand-in. */
function ghostArea(plan: PlanDocument, ghost: CatalogueGhost) {
  const item = plan.items.find((entry) => entry.id === ghost.itemId)
  const drawn = ghostOf(plan, ghost.itemId, ghost.size)
  if (!item || !drawn) return null
  return [...itemPolygon(item), ...footprintOutline(drawn.footprint)]
}

/** What the message says about a choice. */
function toastOf(
  placement: Placement,
  name: string,
  historyStep: number,
): EditorToast {
  return placement.moved > 0
    ? {
        kind: 'moved',
        cm: Math.max(1, Math.round(placement.moved / 10)),
        awayFrom: placement.awayFrom,
        historyStep,
      }
    : { kind: 'chosen', name, historyStep }
}

export function createCatalogueSlice(
  set: SetState,
  get: GetState,
): CatalogueSlice {
  return {
    catalogueGhost: null,
    showCatalogueGhost: (ghost, options) => {
      set({ catalogueGhost: ghost })
      const { plan, viewport, canvasSize } = get()
      const covered = options?.coveredRight ?? 0
      if (ghost === null || canvasSize === null || covered <= 0) return
      const corners = ghostArea(plan, ghost)
      const box =
        corners && boundingBox(corners.map((p) => mmToPx(p, viewport)))
      if (!box) return
      const insets = panelInsets(canvasSize)
      const { dx, dy } = revealDelta(box, {
        left: insets.left,
        top: insets.top,
        right: canvasSize.width - covered,
        bottom: canvasSize.height - insets.bottom,
      })
      if (dx !== 0 || dy !== 0) get().panBy(dx, dy)
    },

    chooseCatalogueProduct: (itemId, product) => {
      const { plan } = get()
      const item = plan.items.find((entry) => entry.id === itemId)
      if (!item) return null
      // Checked first, so that nothing is half done: a locked item could take the product but
      // not its size or place.
      if (item.locked === true) {
        set({ notice: 'locked' })
        return null
      }
      const size = boxOf(item, product)
      // The item lands where the ghost showed it.
      const landing = ghostOf(plan, itemId, size)?.footprint ?? item
      const placement = placementFor(plan, itemId, size) ?? {
        centre: { x: landing.x, y: landing.y },
        moved: 0,
        awayFrom: null,
      }
      const state = get()
      state.beginHistoryGroup()
      try {
        if (state.addProduct(product, itemId) === null) return null
        get().setItemSizeFromProduct(itemId, true)
        const now = get().plan.items.find((entry) => entry.id === itemId)
        if (now && (now.x !== landing.x || now.y !== landing.y))
          get().moveItem(itemId, { x: landing.x - now.x, y: landing.y - now.y })
      } finally {
        state.endHistoryGroup()
      }
      const historyStep = get().lastHistoryStep()
      if (historyStep === null) return null
      set({
        catalogueGhost: null,
        toast: toastOf(placement, product.name, historyStep),
      })
      return { placement, historyStep }
    },

    undoCatalogueChoice: (historyStep) => {
      const state = get()
      // While something is being drawn, undo is about the drawing.
      const isDrawing =
        state.draftPolygon !== null ||
        state.draftRect !== null ||
        state.draftWall !== null
      if (isDrawing || state.lastHistoryStep() !== historyStep) {
        // Said, not silent: the message goes, and the hint says why nothing was undone.
        set({ toast: null, notice: 'choice-not-last' })
        return false
      }
      state.undo()
      set({ toast: null })
      return true
    },

    placeCatalogueProduct: (product, kind) => {
      const entry = CATALOGUE.find((candidate) => candidate.kind === kind)
      if (!entry || get().plan.products.length >= MAX_PRODUCTS) {
        set({ notice: 'product-not-placed' })
        return null
      }
      const template = templateOf(entry)
      const state = get()
      state.beginHistoryGroup()
      let itemId: string
      let isLinked = false
      try {
        // The stand-in as it is; the product's sizes come through "size as the product", which
        // keeps what hangs on the size (a cut, the room under a top, a seat) and the bounds.
        itemId = state.addItem(template)
        isLinked = get().addProduct(product, itemId) !== null
        if (isLinked) get().setItemSizeFromProduct(itemId, true)
      } finally {
        state.endHistoryGroup()
      }
      // A product the plan cannot hold: the item goes too, so nothing is half done.
      if (!isLinked) {
        get().undo()
        // After the undo: a change to the plan clears a notice.
        set({ notice: 'product-not-placed' })
        return null
      }
      return itemId
    },

    toast: null,
    dismissToast: () => set({ toast: null }),
  }
}
