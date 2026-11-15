import { useId, useState } from 'react'
import { ExternalLink, Link2Off, Pencil, Plus, Ruler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import type { Item, Product } from '#/domain'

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

function NoProduct({ itemId }: { itemId: string }) {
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

function LinkedProduct({ item, product }: { item: Item; product: Product }) {
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const setItemProduct = useEditor((state) => state.setItemProduct)
  const applyProductSize = useEditor((state) => state.applyProductSize)
  const [wasSizeRefused, setWasSizeRefused] = useState(false)
  const hasOtherSize = (['width', 'depth', 'height'] as const).some(
    (side) => product[side] !== undefined && product[side] !== item[side],
  )
  return (
    <>
      <p data-testid="item-product-name" className="text-sm font-medium">
        {product.name}
      </p>
      <p className="text-muted-foreground text-xs">
        {product.price !== undefined && product.currency !== undefined
          ? formatPrice(product.price, product.currency, getLocale())
          : m.product_no_price()}
        {product.store ? ` · ${product.store}` : ''}
      </p>
      <div className="-mx-2 flex flex-col">
        {product.url && (
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <a href={product.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink />
              {m.product_open_in_shop()}
            </a>
          </Button>
        )}
        {hasOtherSize && (
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            data-testid="item-use-product-size"
            onClick={() => setWasSizeRefused(!applyProductSize(item.id))}
          >
            <Ruler />
            {m.product_item_use_size()}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          aria-keyshortcuts="B"
          onClick={() => openProductEditor({ productId: product.id })}
        >
          <Pencil />
          {m.product_item_edit()}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          data-testid="item-unlink-product"
          onClick={() => setItemProduct(item.id, null)}
        >
          <Link2Off />
          {m.product_item_unlink()}
        </Button>
      </div>
      {wasSizeRefused && hasOtherSize && (
        <p role="alert" className="text-destructive text-xs">
          {m.product_item_size_refused()}
        </p>
      )}
    </>
  )
}
