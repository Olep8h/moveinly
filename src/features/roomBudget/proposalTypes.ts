// The shapes "Furnish within a budget" works with: what the candidates are, what the view is
// worked out from, and the view itself (rows, the items that take nothing, the note).
import type {
  FitStatus,
  PlanDocument,
  ProposalPlace,
  RoomProposal,
} from '#/domain'
import type { CatalogueCardView } from '#/features/catalogue/remote'
import type { RoomSetRefusal } from '#/features/editor/state/types'

export type BudgetCurrency = 'CZK' | 'EUR'

/** What `useRoomCandidates` gives. */
export interface CandidatesState {
  places: ReadonlyArray<ProposalPlace>
  cards: ReadonlyMap<string, CatalogueCardView>
  failed: ReadonlyArray<string>
  tooMany: ReadonlyArray<string>
  isLoading: boolean
}

export interface RoomProposalInput {
  plan: PlanDocument
  roomId: string
  candidates: CandidatesState
  /** In minor units of `currency`; null while the room has none in this currency. */
  budget: number | null
  currency: BudgetCurrency
  leftOut: ReadonlySet<string>
  /** Place -> the card the person chose for it. */
  pins: Readonly<Record<string, string>>
  /** The set as last solved (`solveRoom`); null while there is no budget. */
  solved: RoomProposal | null
  /** The last "Apply all" that was refused. */
  refusal: { itemIds: string[]; reason: RoomSetRefusal } | null
  /** A budget being typed is not worked out yet: a place with no pick is loading, not empty. */
  isRecalculating?: boolean
}

export type RowState =
  | {
      kind: 'pick'
      card: CatalogueCardView
      /** `blocked`: chosen, but it does not stand next to the rest any more. */
      status: Exclude<FitStatus, 'no'> | 'blocked'
      isPinned: boolean
    }
  /** The person took the place out of the set. */
  | { kind: 'left-out' }
  /** Its candidates are still coming. */
  | { kind: 'loading' }
  /** The catalogue did not answer for it. */
  | { kind: 'failed' }
  /** The catalogue has nothing that fits the place. */
  | { kind: 'none-fits' }
  /** Beyond `MAX_PLACES` (O11). */
  | { kind: 'too-many' }
  /** No budget yet, or none of the set fits it. */
  | { kind: 'no-pick' }

export interface ProposalRowView {
  itemId: string
  name: string
  kind: string
  /** The stand-in's own footprint, mm. */
  width: number
  depth: number
  state: RowState
  /** The place has candidates to swap to. */
  hasAlternatives: boolean
  refusal: RoomSetRefusal | null
}

export interface FixedRowView {
  itemId: string
  name: string
  role: 'chosen' | 'locked' | 'not-in-catalogue'
  product: {
    name: string
    price: number | null
    currency: string | null
    bought: boolean
    imageUrl: string | null
  } | null
}

export type ProposalNote =
  | {
      kind: 'too-small'
      /** The least budget that fits the places (with the pins). */
      minimum: number
      /** Places whose leaving out makes it fit; empty when only raising helps. */
      leaveOut: Array<{ itemId: string; name: string }>
    }
  | { kind: 'over'; by: number }

export interface RoomProposalView {
  rows: ProposalRowView[]
  fixed: FixedRowView[]
  /** No place in the room can take a product (Review Focus 1). */
  isEmpty: boolean
  meter: {
    spent: number
    budget: number
    over: number | null
    left: number | null
  } | null
  note: ProposalNote | null
  /** What is chosen plus the proposal, per currency; never converted (O6). */
  wholeRoom: Array<{ currency: string; total: number }>
  /** The picks in the proposal's order (the heaviest place first). */
  choices: Array<{
    itemId: string
    card: CatalogueCardView
    box: ProposalPlace['candidates'][number]['box']
  }>
  canApply: boolean
}
