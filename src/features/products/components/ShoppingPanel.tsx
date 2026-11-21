import { ShoppingCart } from 'lucide-react'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import { useShoppingList } from '../useShoppingList'

/** The shopping list at a glance, in the editor's side column: how much, and the way to open it. */
export function ShoppingPanel() {
  const setOpen = useEditor((state) => state.setShoppingListOpen)
  const { lines, budget } = useShoppingList()
  const locale = getLocale()
  const sums = budget.totals.map(({ currency, total }) =>
    formatPrice(total, currency, locale),
  )
  return (
    <section className="bg-card shrink-0 rounded-xl border p-2 shadow-sm">
      <button
        type="button"
        data-testid="shopping-open"
        aria-keyshortcuts="Shift+B"
        title={`${m.shopping_open()} (Shift+B)`}
        className="hover:bg-accent focus-visible:ring-ring flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none focus-visible:ring-2"
        onClick={() => setOpen(true)}
      >
        <ShoppingCart className="text-muted-foreground size-4 shrink-0" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-medium">{m.shopping_title()}</span>
          <span className="text-muted-foreground truncate text-xs tabular-nums">
            {[m.shopping_count({ count: lines.length }), ...sums].join(' · ')}
          </span>
        </span>
      </button>
    </section>
  )
}
