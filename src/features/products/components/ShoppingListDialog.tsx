import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '#/components/ui/dialog'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { useShoppingList } from '../useShoppingList'
import { BudgetSummary } from './BudgetSummary'
import { ShoppingRow } from './ShoppingRow'

/** Everything that is to be bought for the plan, with what it costs. */
export function ShoppingListDialog() {
  const isOpen = useEditor((state) => state.isShoppingListOpen)
  const setOpen = useEditor((state) => state.setShoppingListOpen)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  // The product form opens over the list; the list waits behind it.
  const isFormOpen = useEditor((state) => state.productEditor !== null)
  const { lines, budget } = useShoppingList()
  return (
    <Dialog open={isOpen && !isFormOpen} onOpenChange={setOpen}>
      <DialogContent
        closeLabel={m.shopping_close()}
        aria-describedby={undefined}
      >
        <DialogTitle>{m.shopping_title()}</DialogTitle>
        {lines.length === 0 ? (
          <p className="text-muted-foreground text-sm text-pretty">
            {m.shopping_empty()}
          </p>
        ) : (
          <ul className="flex flex-col">
            {lines.map((line) => (
              <ShoppingRow key={line.product.id} line={line} />
            ))}
          </ul>
        )}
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
