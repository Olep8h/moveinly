// "Furnish within a budget" (D1): which room's panel is open, the set drawn faintly on the plan,
// and applying the set: every product stood in its stand-in as one undo step, all or nothing.
import { MAX_PRODUCTS, itemsInRoom } from '#/domain'
import { standProduct } from './catalogueChoice'
import type {
  GetState,
  RoomBudgetSlice,
  RoomSetRefusal,
  SetState,
} from './types'

function refused(itemIds: string[], reason: RoomSetRefusal) {
  return { kind: 'refused' as const, itemIds, reason }
}

export function createRoomBudgetSlice(
  set: SetState,
  get: GetState,
): RoomBudgetSlice {
  return {
    roomBudget: null,
    openRoomBudget: (roomId) => {
      if (!get().plan.rooms.some((room) => room.id === roomId)) return false
      // Both panels stand at the right edge: one at a time.
      set({ roomBudget: { roomId }, catalogueFinder: null })
      return true
    },
    // The ghosts go with the panel (`withPanelsOf` in `editorStore.ts`).
    closeRoomBudget: () => set({ roomBudget: null }),

    proposalGhosts: [],
    showProposalGhosts: (ghosts) => set({ proposalGhosts: ghosts }),

    applyRoomProposal: (roomId, choices) => {
      const { plan } = get()
      const ids = choices.map((choice) => choice.itemId)
      const room = plan.rooms.find((entry) => entry.id === roomId)
      if (!room || choices.length === 0) return refused(ids, 'gone')
      // Everything is checked first, so that nothing is half done. A stand-in is still a place
      // while it is in the room and has no product (one chosen meanwhile is not replaced).
      const places = new Map(
        itemsInRoom(plan, roomId)
          .filter((item) => item.productId === undefined)
          .map((item) => [item.id, item]),
      )
      const seen = new Set<string>()
      const gone = ids.filter((id) => {
        const isRepeated = seen.has(id)
        seen.add(id)
        return isRepeated || !places.has(id)
      })
      if (gone.length > 0) return refused(gone, 'gone')
      const locked = ids.filter((id) => places.get(id)?.locked === true)
      if (locked.length > 0) return refused(locked, 'locked')
      const capacity = MAX_PRODUCTS - plan.products.length
      if (choices.length > capacity)
        return refused(ids.slice(Math.max(0, capacity)), 'products-full')

      const state = get()
      let failed: string | null = null
      state.beginHistoryGroup()
      try {
        for (const choice of choices) {
          if (!standProduct(get, choice.itemId, choice.product)) {
            failed = choice.itemId
            break
          }
        }
      } finally {
        state.endHistoryGroup()
      }
      if (failed !== null) {
        // Only what this group did is taken back (and forgotten: nothing to redo), never an earlier step.
        if (get().plan !== plan) get().discardLastStep()
        return refused([failed], 'invalid')
      }
      const historyStep = get().lastHistoryStep()
      if (historyStep === null || get().plan === plan)
        return refused(ids, 'invalid')
      set({
        catalogueGhost: null,
        proposalGhosts: [],
        toast: {
          kind: 'room-set',
          count: choices.length,
          room: room.name,
          historyStep,
        },
      })
      return { kind: 'applied', historyStep, count: choices.length }
    },
  }
}
