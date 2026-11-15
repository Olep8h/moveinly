import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import type { Budget } from '#/domain'

/** What the shopping list adds up to: one sum per currency, and what is left out of it. */
export function BudgetSummary({ budget }: { budget: Budget }) {
  const locale = getLocale()
  if (budget.totals.length === 0 && budget.withoutPrice === 0) return null
  return (
    <div data-testid="budget" className="flex flex-col gap-1 border-t pt-3">
      {budget.totals.map(({ currency, total, bought }) => (
        <p key={currency} className="flex items-baseline justify-between gap-4">
          <span className="font-semibold">{m.shopping_total()}</span>
          <span className="flex flex-col items-end tabular-nums">
            <span className="text-lg font-semibold">
              {formatPrice(total, currency, locale)}
            </span>
            {bought > 0 && (
              <span className="text-muted-foreground text-xs">
                {m.shopping_total_bought({
                  amount: formatPrice(bought, currency, locale),
                })}
              </span>
            )}
          </span>
        </p>
      ))}
      {budget.withoutPrice > 0 && (
        <p className="text-muted-foreground text-xs">
          {m.shopping_without_price({ count: budget.withoutPrice })}
        </p>
      )}
    </div>
  )
}
