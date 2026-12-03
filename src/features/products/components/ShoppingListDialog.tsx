import { Plus, ShoppingCart } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { useReturnFocus } from '../useReturnFocus'
import { useShoppingList } from '../useShoppingList'
import { BudgetSummary } from './BudgetSummary'
import { SHOPPING_TRIGGER_ATTRIBUTE } from './ShoppingButton'
import { ShoppingRow } from './ShoppingRow'

/** Everything that is to be bought for the plan, with what it costs. */
export function ShoppingListDialog() {
  const isOpen = useEditor((state) => state.isShoppingListOpen)
  const setOpen = useEditor((state) => state.setShoppingListOpen)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const { lines, budget } = useShoppingList()
  const returnFocus = useReturnFocus(() =>
    document.querySelector<HTMLElement>(`[${SHOPPING_TRIGGER_ATTRIBUTE}]`),
  )
  return (
    // The product form opens over the list, which stays where it is: when the form closes, the
    // focus goes back to the button it was opened with. Large, and only the list scrolls
    // (review of 2026-11-30): the title and Close stay put.
    <Dialog open={isOpen} onOpenChange={setOpen}>
      <DialogContent
        closeLabel={m.shopping_close()}
        aria-describedby={undefined}
        className="flex max-h-[85dvh] w-[min(1100px,92vw)] max-w-none flex-col overflow-hidden sm:max-w-none"
        {...returnFocus}
      >
        <DialogTitle className="pr-8">{m.shopping_title()}</DialogTitle>
        <div
          data-testid="shopping-scroll"
          className="-mx-2 min-h-0 flex-1 overflow-auto px-2"
        >
          {lines.length === 0 ? (
            <EmptyState icon={ShoppingCart} text={m.shopping_empty()} />
          ) : (
            <ul className="flex min-w-max flex-col">
              {lines.map((line) => (
                <ShoppingRow key={line.product.id} line={line} />
              ))}
            </ul>
          )}
        </div>
        <BudgetSummary budget={budget} />
        <div>
          <Button
            variant="secondary"
            size="sm"
            data-testid="shopping-add"
            onClick={() => openProductEditor({})}
          >
            <Plus />
            {m.shopping_add()}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
