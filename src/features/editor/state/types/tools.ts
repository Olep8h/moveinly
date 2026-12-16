export type Tool =
  | 'select'
  | 'rect'
  | 'polygon'
  | 'wall'
  | 'column'
  | 'door'
  | 'window'
  | 'calibrate'
  /** The tape measure: changes nothing. */
  | 'tape'

/**
 * Why the last edit was refused, when the reason is not obvious from the plan.
 * Shown as a hint; cleared by the next change to the plan, the selection or the tool.
 */
export type Notice =
  /** A corner cannot be added in the middle of a door or window. */
  | 'opening-in-the-way'
  /** A corner cannot be removed while a wall that meets in it has a door or window. */
  | 'corner-has-opening'
  /** The wall chosen for a door or window is too short, or full. */
  | 'no-room-for-opening'
  /** A side with a door or window in it has to stay a wall. */
  | 'side-has-opening'
  /** The wall of a door or window has no room for a copy of it. */
  | 'no-room-for-copy'
  /** A wall drawn across a room has divided it in two. */
  | 'room-divided'
  /** A wall stops a little short of the room's walls: the room is still one. */
  | 'wall-stops-short'
  /** An item cannot be stood on anything: nothing is under it, or there is no room above. */
  | 'nothing-under'
  /** The change would move, reshape or remove something that is locked. */
  | 'locked'
  /** An item cannot be placed by a wall: there is none on that side of it. */
  | 'no-wall-there'
  /** The size of an item cannot be changed: it follows its product. */
  | 'size-from-product'
  /** A product's size was changed, and the items that follow it took the new size. */
  | 'product-size-applied'
  /** The catalogue has nothing of the item's kind, so it cannot be looked for there. */
  | 'no-catalogue-kind'
  /** A product from the catalogue could not be put on the plan: too many products, or one the plan cannot hold. */
  | 'product-not-placed'
  /** "Undo" of a choice from the catalogue came after something else: the plan changed since. */
  | 'choice-not-last'

/** What is selected on the plan: one thing at a time. */
export interface Selection {
  kind: 'room' | 'wall' | 'structure' | 'opening' | 'item'
  id: string
}

/** The active tool, the selection and the notice. */
export interface ToolsSlice {
  tool: Tool
  selection: Selection | null
  notice: Notice | null
  /** The id of the selected room; null when nothing or something else is selected. */
  selectedRoomId: string | null

  setTool: (tool: Tool) => void
  /** Drops whatever is being drawn. */
  clearDraft: () => void
  /** Selects one thing on the plan, or nothing. A selection that does not exist is ignored. */
  select: (selection: Selection | null) => void
  selectRoom: (roomId: string | null) => void
  /** Selects the next (1) or previous (-1) thing on the plan: rooms, walls, openings, then items. */
  selectNext: (direction: 1 | -1) => void
  /** Deletes whatever is selected. */
  deleteSelection: () => void
  /** Copies the selected item, column, door or window; the copy's id, or null when nothing was copied. */
  duplicateSelection: () => string | null
  /** Turns the selected item or column by so many degrees. False when nothing selected can be turned. */
  rotateSelection: (deltaDegrees: number) => boolean
}
