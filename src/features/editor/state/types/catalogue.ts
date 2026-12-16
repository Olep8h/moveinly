import type { Placement, ProductBox } from '#/domain'
import type { ProductInput } from './products'

/** A product of the catalogue as it would stand in a stand-in's place, drawn over the plan. */
export interface CatalogueGhost {
  itemId: string
  size: ProductBox
}

/** A short message about what just happened to the plan, with "Undo" (see `ActionToast`). */
export type EditorToast = {
  /** The history step the message is about: "Undo" acts only while it is the last one. */
  historyStep: number
} & (
  | { kind: 'chosen'; name: string }
  | { kind: 'moved'; cm: number; awayFrom: Placement['awayFrom'] }
  /** A room's set from "Furnish within a budget": how many products, and the room's name. */
  | { kind: 'room-set'; count: number; room: string }
  /** A draft from "Plan from a picture": its rooms, doors (passages too) and windows. */
  | { kind: 'draft-added'; rooms: number; doors: number; windows: number }
  /** The flat's box made from its size. */
  | { kind: 'box-added' }
)

/** Products from the catalogue on the plan: the ghost of one, and choosing it (C4). */
export interface CatalogueSlice {
  /** The product the pointer or the focus is on in "Find in catalogue"; null when none. */
  catalogueGhost: CatalogueGhost | null
  /**
   * Shows a product's ghost, or hides it (null). With `coveredRight` (the pixels of the canvas's
   * right side a panel covers) the view pans when the ghost or its stand-in would be under it.
   */
  showCatalogueGhost: (
    ghost: CatalogueGhost | null,
    options?: { coveredRight?: number },
  ) => void
  /**
   * Chooses a product for an item, as one undo step: adds it, links it, gives the item its size
   * and puts the item where the ghost showed it. Null when refused (a locked item: the notice
   * `locked`; no room for another product); nothing is changed then.
   */
  chooseCatalogueProduct: (
    itemId: string,
    product: ProductInput,
  ) => { placement: Placement; historyStep: number } | null
  /** Takes back a choice, only while it is still the last step. False when it did nothing. */
  undoCatalogueChoice: (historyStep: number) => boolean
  /**
   * Puts a product from the page `/catalog` on the plan, as one undo step: a new item of the
   * furniture `kind` at the product's size (a side it does not state is the kind's usual one),
   * where it can be seen, with the product linked and "size as the product" on. Returns the
   * item's id (it is selected), or null when nothing was changed (an unknown kind, no room for
   * another product).
   */
  placeCatalogueProduct: (product: ProductInput, kind: string) => string | null
  /** The message about the last choice; it goes away on any later change to the plan. */
  toast: EditorToast | null
  dismissToast: () => void
}
