import type { AlignMode, AlignmentGuide, Side } from '#/domain'

/** How an item is to be placed: by the walls around it, or by another item (see `plan/align.ts`). */
export type AlignCommand =
  /** In the middle between the walls on its left and right (`x`), or above and below it (`y`). */
  | { kind: 'centre'; axis: 'x' | 'y' }
  /** Against the wall on one side. */
  | { kind: 'flush'; side: Side }
  /** At an exact distance from the wall on one side, in millimetres. */
  | { kind: 'offset'; side: Side; distance: number }
  /** A side, or the middle, on a line with that of another item. */
  | { kind: 'with'; otherId: string; mode: AlignMode }

/** Placing furniture by what is around it. */
export interface AlignSlice {
  /** The alignments the item being dragged is in: shown as lines across the plan. */
  guides: ReadonlyArray<AlignmentGuide>
  setGuides: (guides: ReadonlyArray<AlignmentGuide>) => void
  /** Moves an item as the command says. False when it cannot be done (no wall on that side, no such item). */
  alignItem: (itemId: string, command: AlignCommand) => boolean
}
