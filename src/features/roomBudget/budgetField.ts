// What the budget's field and slider write to the room: only what the person changed, and only
// in the market's currency once it is known (Review Focus 6: never a CZK amount read as EUR).
import { readBudget } from './roomSolve'
import type { BudgetCurrency } from './proposalTypes'

/** The amount to write when the field is left or Enter is pressed; null: write nothing. */
export function fieldCommit(input: {
  /** The person typed in the field since it last showed the room's budget. */
  isEdited: boolean
  text: string
  budget: number | null
  /** Null while the market is unknown. */
  currency: BudgetCurrency | null
}): number | null {
  if (!input.isEdited || input.currency === null) return null
  const value = readBudget(input.text, input.currency, input.budget)
  return value === null || value === input.budget ? null : value
}

/** The amount to write when the slider is let go; null: write nothing. */
export function sliderCommit(
  value: number,
  budget: number | null,
  currency: BudgetCurrency | null,
): number | null {
  return currency === null || value === budget ? null : value
}

/** The amount a typed budget is proposed for after the pause; null: the text is not a budget yet. */
export function typedDraft(
  text: string,
  budget: number | null,
  currency: BudgetCurrency | null,
): number | null {
  if (currency === null) return null
  return readBudget(text, currency, budget)
}
