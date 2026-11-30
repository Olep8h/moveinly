import type { Item, ItemShape, PlanDocument, Point } from '#/domain'

/** What a new furniture item starts as (see `items/presets.ts`). */
export interface ItemTemplate {
  kind: string
  name: string
  width: number
  depth: number
  height: number
  color: string
  /** A rectangle when absent. */
  shape?: ItemShape
  /** Height of the bottom above the floor, for things that hang on a wall. On the floor when absent. */
  elevation?: number
  /** Free height under it (a table), and the height of its seat (a chair): see the item schema. */
  clearanceUnder?: number
  seatHeight?: number
}

/** Furniture items. */
export interface ItemsSlice {
  /** Items that overlap a wall or another item, kept up to date with the plan. */
  collidingItemIds: ReadonlySet<string>
  /** Items that stand where a door opens, kept up to date with the plan. */
  doorBlockedItemIds: ReadonlySet<string>
  /** Items that cover most of a window they stand in front of, kept up to date with the plan. */
  windowBlockedItemIds: ReadonlySet<string>
  /**
   * Adds a furniture item and returns its id. Without `at` it goes to the middle of the view,
   * or beside what already stands there; with `at` (plan millimetres) exactly there.
   */
  addItem: (template: ItemTemplate, at?: Point) => string
  /** Adds a copy of an item next to it. Returns the id of the copy. */
  duplicateItem: (itemId: string) => string | null
  moveItem: (itemId: string, delta: Point) => void
  /** Turns an item by an angle in degrees, clockwise on screen. */
  rotateItem: (itemId: string, deltaDegrees: number) => void
  /**
   * Turns an item to an angle. `origin` is the plan as it was when a turning drag began: what
   * stands on the item is then placed from there (see `rotateWithRiders`).
   */
  setItemRotation: (
    itemId: string,
    degrees: number,
    origin?: PlanDocument,
  ) => boolean
  setItemSize: (
    itemId: string,
    size: {
      width?: number
      depth?: number
      height?: number
      elevation?: number
    },
  ) => boolean
  /** Sets position and size together: what dragging a side or corner of an item does. */
  setItemFootprint: (
    itemId: string,
    footprint: { x: number; y: number; width: number; depth: number },
    /** The item as it was when the drag began: the cut of a corner piece is scaled from it. */
    reference?: Item,
  ) => boolean
  /** Sets the width of the arms or the depth of the back of a U-shaped item. False for another shape, or sizes that leave no notch. */
  setItemArms: (
    itemId: string,
    arms: { armWidth?: number; seatDepth?: number },
  ) => boolean
  /**
   * How the item stacks: the free height under it (0 removes it), and whether overlaps with it
   * are reported at all.
   */
  setItemStacking: (
    itemId: string,
    stacking: { clearanceUnder?: number; ignoreOverlap?: boolean },
  ) => boolean
  /** Puts down what no longer has its support under it: called when a resize drag ends. */
  settleItems: () => void
  /** Lifts the item onto the highest thing under its centre. False when nothing is there, or it would not fit under the ceiling. */
  standItemOn: (itemId: string) => boolean
  /** Makes the item a rectangle, an ellipse, a corner piece (an L) or a U, with a cut of a default size. */
  setItemShape: (itemId: string, kind: ItemShape['kind']) => void
  /** Sets the size or the side of the cut of an L-shaped item. False for another shape, or a cut that does not fit. */
  setItemCut: (
    itemId: string,
    cut: { cutWidth?: number; cutDepth?: number; cutSide?: 'left' | 'right' },
  ) => boolean
  /** Sets the colour, given as #rrggbb. */
  setItemColor: (itemId: string, color: string) => boolean
  renameItem: (itemId: string, name: string) => void
  deleteItem: (itemId: string) => void
}
