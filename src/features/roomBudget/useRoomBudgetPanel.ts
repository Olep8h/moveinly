import { useEffect, useRef, useState } from 'react'
import { useBudgetAnnouncement } from './useBudgetAnnouncement'
import { useBudgetField } from './useBudgetField'
import { useProposalGhosts } from './useProposalGhosts'
import { useRoomBudget } from './useRoomBudget'
import type { KeyboardEvent } from 'react'

/** The attribute of a row's Swap button; its value is the place's item id. */
export const SWAP_ATTRIBUTE = 'data-room-budget-swap'

/**
 * The panel's whole state: the room's budget and set (`useRoomBudget`), the budget field, the
 * ghosts on the plan, the open alternatives, the announcement, the focus and Escape.
 */
export function useRoomBudgetPanel(props: {
  roomId: string
  onClose: () => void
  onApplied: () => void
}) {
  const budget = useRoomBudget(props.roomId, props.onApplied)
  const panelRef = useRef<HTMLElement>(null)
  const [openAlternatives, setOpenAlternatives] = useState<string | null>(null)
  const note = budget.view.note
  const field = useBudgetField({
    budget: budget.budget,
    currency: budget.knownCurrency,
    minimum: note?.kind === 'too-small' ? note.minimum : null,
    onDraft: budget.setDraft,
    onTyping: budget.setTyping,
    onCommit: budget.commitBudget,
  })
  const ghosts = useProposalGhosts(panelRef, budget.view.choices)
  const announcement = useBudgetAnnouncement(
    budget.shownBudget,
    budget.view.choices,
    budget.currency,
  )

  // Opened by a key or a button, the focus moves in; once the market is known (the field takes a
  // value only then), to the budget when the room has none here, unless the person moved on.
  useEffect(() => panelRef.current?.focus({ preventScroll: true }), [])
  const isFieldReady = !field.isDisabled
  const hasBudget = budget.budget !== null
  const hasPlacedFocus = useRef(false)
  useEffect(() => {
    if (!isFieldReady || hasPlacedFocus.current) return
    hasPlacedFocus.current = true
    if (!hasBudget && document.activeElement === panelRef.current)
      field.inputRef.current?.focus({ preventScroll: true })
  }, [isFieldReady, hasBudget, field.inputRef])

  const focusSwap = (itemId: string) =>
    panelRef.current
      ?.querySelector<HTMLElement>(
        `[${SWAP_ATTRIBUTE}="${CSS.escape(itemId)}"]`,
      )
      ?.focus()

  const closeAlternatives = () => {
    const itemId = openAlternatives
    setOpenAlternatives(null)
    if (itemId !== null) requestAnimationFrame(() => focusSwap(itemId))
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    // Handled here: the editor's own Escape (which clears the selection) must not run too.
    event.preventDefault()
    event.stopPropagation()
    if (openAlternatives !== null) closeAlternatives()
    else props.onClose()
  }

  return {
    ...budget,
    panelRef,
    field,
    announcement,
    hover: ghosts.hover,
    openAlternatives,
    toggleAlternatives: (itemId: string) =>
      setOpenAlternatives((current) => (current === itemId ? null : itemId)),
    /** "Use" in the alternatives: pinned, the list closes, the focus is back on Swap. */
    use: (itemId: string, cardId: string) => {
      budget.pin(itemId, cardId)
      closeAlternatives()
    },
    onKeyDown,
  }
}

export type RoomBudgetPanelState = ReturnType<typeof useRoomBudgetPanel>
