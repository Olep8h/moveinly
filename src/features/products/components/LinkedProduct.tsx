import { useState } from 'react'
import { ExternalLink, Link2Off, Pencil, Ruler } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import type { Item, Product } from '#/domain'

/** The product an item is: what it costs, the way to the shop, and what can be done with the link between the two. */
export function LinkedProduct({
  item,
  product,
}: {
  item: Item
  product: Product
}) {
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
