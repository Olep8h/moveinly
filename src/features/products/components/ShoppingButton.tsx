import { ShoppingCart } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { useRolledValues } from '#/lib/useRolledValues'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { shoppingButtonText } from '../shoppingButton'
import { useShoppingList } from '../useShoppingList'

/** Marks the header's cart: the list gives the focus back to it in the 3D view. */
export const SHOPPING_TRIGGER_ATTRIBUTE = 'data-shopping-trigger'

/**
 * The shopping list in the project's header: the cart and the sum, the words from 1536 px. Under
 * 1280 px the sum is the short one ("126 tis. Kč", no "+N"), and with `compact` (a failed save,
 * whose "Try again" must stay whole) only the cart. Its name is its words and the sum in sight
 * (WCAG 2.5.3: the hidden sums are left out of it); the exact sums are in its title.
 * It opens the list in the plan and in the 3D view, and so does Shift+B.
 */
export function ShoppingButton(props: { compact?: boolean }) {
  const setOpen = useEditor((state) => state.setShoppingListOpen)
  const { lines, budget } = useShoppingList()
  // A4: the sums roll to their new values (after "Choose", a price, an undo).
  const totals = useRolledValues(
    budget.totals.map((entry) => entry.total),
    budget.totals.map((entry) => entry.currency).join(),
  )
  const shown = {
    ...budget,
    totals: budget.totals.map((entry, index) => ({
      ...entry,
      total: totals[index] ?? entry.total,
    })),
  }
  const text = shoppingButtonText(lines, shown, getLocale())
  return (
    <Button
      variant="ghost"
      size="sm"
      data-testid="shopping-open"
      {...{ [SHOPPING_TRIGGER_ATTRIBUTE]: '' }}
      title={text.title}
      aria-keyshortcuts="Shift+B"
      className="shrink-0"
      onClick={() => setOpen(true)}
    >
      <ShoppingCart />
      <span className="sr-only 2xl:not-sr-only">{m.shopping_title()}</span>
      {text.visible !== '' && (
        <>
          <span className="hidden tabular-nums xl:inline">{text.visible}</span>
          {!props.compact && (
            <span className="tabular-nums xl:hidden">{text.short}</span>
          )}
        </>
      )}
    </Button>
  )
}
