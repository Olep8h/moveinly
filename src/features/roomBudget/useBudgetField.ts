import { useMemo, useRef, useState } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { budgetInputText, rangeTop } from './proposalText'
import { readBudget } from './roomSolve'
import type { BudgetCurrency } from './proposalTypes'

/** The slider moves by 100 Kč or 4 EUR, the knapsack's own step. */
const RANGE_STEP: Record<BudgetCurrency, number> = { CZK: 10_000, EUR: 400 }

/**
 * The budget's number field and slider. The field is written to the room when it is left or
 * Enter is pressed (an unreadable value shows the last budget again); the slider shows the set
 * as it moves (`onDraft`) and writes the room once it is let go: one undo step per change.
 */
export function useBudgetField(input: {
  budget: number | null
  currency: BudgetCurrency
  minimum: number | null
  onDraft: (amount: number | null) => void
  onCommit: (amount: number | null) => void
}) {
  const { budget, currency } = input
  const locale = getLocale()
  const inputRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(() =>
    budgetInputText(budget, currency, locale),
  )
  const [isEditing, setEditing] = useState(false)
  const [held, setHeld] = useState<number | null>(null)
  // Shown from the room while the field is not being typed in (a raise, an undo, the slider).
  const shownText = isEditing
    ? text
    : budgetInputText(held ?? budget, currency, locale)
  // The top stays put while the slider is held.
  const top = useMemo(
    () => rangeTop(budget, input.minimum, currency),
    [budget, input.minimum, currency],
  )

  const commitText = () => {
    setEditing(false)
    input.onCommit(readBudget(text, currency, budget))
  }
  const release = () => {
    if (held === null) return
    setHeld(null)
    input.onCommit(held)
  }

  return {
    inputRef,
    text: shownText,
    onTextChange: (value: string) => {
      setEditing(true)
      setText(value)
    },
    onTextCommit: commitText,
    range: {
      min: RANGE_STEP[currency],
      max: top,
      step: RANGE_STEP[currency],
      value: Math.min(top, held ?? budget ?? 0),
    },
    onRangeInput: (value: number) => {
      setHeld(value)
      input.onDraft(value)
    },
    onRangeRelease: release,
  }
}
