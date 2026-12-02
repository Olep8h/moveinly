import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { fieldCommit, sliderCommit } from './budgetField'
import { budgetInputText, rangeTop } from './proposalText'
import type { BudgetCurrency } from './proposalTypes'

/** The slider moves by 100 Kč or 4 EUR, the knapsack's own step. */
const RANGE_STEP: Record<BudgetCurrency, number> = { CZK: 10_000, EUR: 400 }

/**
 * The budget's number field and slider. The field shows the room's budget until the person types;
 * what was typed is written when the field is left or Enter is pressed (an unreadable value shows
 * the budget again), and nothing is written for a field only passed through. The slider shows the
 * set as it moves (`onDraft`) and writes the room on its native `change` (let go): one undo step
 * per change. Nothing is written while the market, so the currency, is unknown (`currency` null).
 */
export function useBudgetField(input: {
  budget: number | null
  currency: BudgetCurrency | null
  minimum: number | null
  onDraft: (amount: number | null) => void
  onCommit: (amount: number) => void
}) {
  const { budget, currency } = input
  const locale = getLocale()
  const inputRef = useRef<HTMLInputElement>(null)
  // What the person typed; null while the field shows the room's budget.
  const [typed, setTyped] = useState<string | null>(null)
  const [held, setHeld] = useState<number | null>(null)
  const shownCurrency = currency ?? 'CZK'
  const text = typed ?? budgetInputText(held ?? budget, shownCurrency, locale)
  // The top stays put while the slider is held.
  const top = useMemo(
    () => rangeTop(budget, input.minimum, shownCurrency),
    [budget, input.minimum, shownCurrency],
  )

  // The slider is written once let go: the native `change` (React's `onChange` is `input`). The
  // held value is kept in a ref too: a key's `input` and `change` come before React renders.
  const heldNow = useRef<number | null>(null)
  const latest = useRef({ budget, currency, input })
  useEffect(() => {
    latest.current = { budget, currency, input }
  })
  // A ref callback: the slider may be drawn after the panel (once the session is known).
  const rangeRef = useCallback((range: HTMLInputElement | null) => {
    if (!range) return
    const onChange = () => {
      const now = latest.current
      const value = heldNow.current
      if (value === null) return
      heldNow.current = null
      setHeld(null)
      const amount = sliderCommit(value, now.budget, now.currency)
      if (amount === null) now.input.onDraft(null)
      else now.input.onCommit(amount)
    }
    range.addEventListener('change', onChange)
    return () => range.removeEventListener('change', onChange)
  }, [])

  return {
    inputRef,
    rangeRef,
    text,
    isDisabled: currency === null,
    onTextChange: (value: string) => setTyped(value),
    onTextCommit: () => {
      const amount = fieldCommit({
        isEdited: typed !== null,
        text: typed ?? '',
        budget,
        currency,
      })
      setTyped(null)
      if (amount !== null) input.onCommit(amount)
    },
    range: {
      min: RANGE_STEP[shownCurrency],
      max: top,
      step: RANGE_STEP[shownCurrency],
      value: Math.min(top, held ?? budget ?? 0),
    },
    onRangeInput: (value: number) => {
      heldNow.current = value
      setHeld(value)
      input.onDraft(value)
    },
  }
}
