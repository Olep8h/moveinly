import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { LinkedProduct } from './LinkedProduct'
import { NoProduct } from './NoProduct'
import type { Item } from '#/domain'

/** The real product a piece of furniture is going to be: shown in the item's properties. */
export function ItemProduct({ item }: { item: Item }) {
  const product = useEditor((state) =>
    state.plan.products.find((entry) => entry.id === item.productId),
  )
  return (
    <section
      aria-label={m.product_item_title()}
      className="flex flex-col gap-1.5 border-t pt-2"
    >
      <h3 className="text-muted-foreground text-xs font-medium">
        {m.product_item_title()}
      </h3>
      {product ? (
        <LinkedProduct item={item} product={product} />
      ) : (
        <NoProduct itemId={item.id} />
      )}
    </section>
  )
}
