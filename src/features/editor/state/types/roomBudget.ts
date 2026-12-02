import type { CatalogueGhost } from './catalogue'
import type { ProductInput } from './products'

/** Why a room's set was not applied; nothing was changed then. */
export type RoomSetRefusal =
  /** A stand-in is locked. */
  | 'locked'
  /** A stand-in left the plan or the room, or took a product meanwhile. */
  | 'gone'
  /** The plan cannot hold that many more products (`MAX_PRODUCTS`). */
  | 'products-full'
  /** The plan refused a product as not sound. */
  | 'invalid'

/** "Furnish within a budget" for a room (D1): the open panel, the set's ghosts, applying it. */
export interface RoomBudgetSlice {
  /** Present while the panel is open for a room; it closes when the room goes away. */
  roomBudget: { roomId: string } | null
  /** Opens the panel; false for a room that is not on the plan. Closes "Find in catalogue". */
  openRoomBudget: (roomId: string) => boolean
  closeRoomBudget: () => void
  /** The whole set drawn faintly; `catalogueGhost` stays the one under the pointer. */
  proposalGhosts: CatalogueGhost[]
  showProposalGhosts: (ghosts: CatalogueGhost[]) => void
  /**
   * Stands every chosen product in its stand-in, in the order given, as one undo step, all or
   * nothing (each as "Choose" in "Find in catalogue" would). Sets the message `room-set`.
   */
  applyRoomProposal: (
    roomId: string,
    choices: ReadonlyArray<{ itemId: string; product: ProductInput }>,
  ) =>
    | { kind: 'applied'; historyStep: number; count: number }
    | { kind: 'refused'; itemIds: string[]; reason: RoomSetRefusal }
}
