import { useId } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { FindInCatalogue } from './FindInCatalogue'
import type { Item } from '#/domain'

/**
 * An item that is no product yet: find one in the catalogue, add one by link, or say it is one
 * of those already on the list.
 */
export function NoProduct({ item }: { item: Item }) {
  const itemId = item.id
  const products = useEditor((state) => state.plan.products)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const setItemProduct = useEditor((state) => state.setItemProduct)
  const selectId = useId()
  return (
    <>
      <p className="text-muted-foreground text-xs text-pretty">
        {m.product_item_none()}
      </p>
      <Button
        variant="secondary"
        size="sm"
        data-testid="item-add-product"
        aria-keyshortcuts="B"
        onClick={() => openProductEditor({ itemId })}
      >
        <Plus />
        {m.product_item_add()}
      </Button>
      <FindInCatalogue item={item} />
      {products.length > 0 && (
        <div className="flex flex-col gap-1">
          <label htmlFor={selectId} className="text-xs">
            {m.product_item_choose()}
          </label>
          <select
            id={selectId}
            data-testid="item-choose-product"
            value=""
            className="border-input focus-visible:ring-ring h-7 min-w-0 rounded-md border bg-transparent px-1 text-xs outline-none focus-visible:ring-2"
            onChange={(event) => {
              if (event.currentTarget.value !== '')
                setItemProduct(itemId, event.currentTarget.value)
            }}
          >
            <option value="">{m.product_item_choose_placeholder()}</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  )
}
