import { useEffect, useRef, useState } from 'react'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { RoomProposalView } from './proposalTypes'

/** Said once the budget has stopped moving, not on every step of the slider. */
const QUIET_MS = 500

/**
 * What a screen reader hears after the budget changed: the set's new total and how many of its
 * products changed. One polite sentence, half a second after the last change.
 */
export function useBudgetAnnouncement(
  budget: number | null,
  choices: RoomProposalView['choices'],
  currency: string,
): string {
  const [message, setMessage] = useState('')
  const latest = useRef(choices)
  latest.current = choices
  // The set as last said (or as it stood before the budget moved).
  const said = useRef(new Map<string, string>())
  const isPending = useRef(false)
  const isFirst = useRef(true)
  const mapOf = (list: RoomProposalView['choices']) =>
    new Map(list.map((choice) => [choice.itemId, choice.card.id]))

  useEffect(() => {
    // What the panel opened with is the starting point, not news.
    if (isFirst.current) {
      isFirst.current = false
      return
    }
    isPending.current = true
    const timer = window.setTimeout(() => {
      isPending.current = false
      const now = latest.current
      const changed = now.filter(
        (choice) => said.current.get(choice.itemId) !== choice.card.id,
      ).length
      said.current = mapOf(now)
      const total = now.reduce((sum, choice) => sum + choice.card.price, 0)
      setMessage(
        m.room_budget_announce({
          total: formatPrice(total, currency, getLocale()),
          count: changed,
        }),
      )
    }, QUIET_MS)
    return () => {
      isPending.current = false
      window.clearTimeout(timer)
    }
  }, [budget, currency])

  // Changes that come without a budget change (answers arriving, a swap) are the new start.
  useEffect(() => {
    if (!isPending.current) said.current = mapOf(choices)
  }, [choices])

  return message
}
