import { ExternalLink, Link2Off, Pencil, Scale } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { priceComparison } from '../compare'
import { formatPrice } from '../price'
import { ProductSizeLink } from './ProductSizeLink'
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
  // Other shops may sell the same thing for less: a search for it by name, on another site.
  const comparison = priceComparison(product, getLocale())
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
        {comparison && (
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <a
              href={comparison.url}
              target="_blank"
              rel="noopener noreferrer"
              // The comparison site is not told which page of ours sent the visitor.
              referrerPolicy="no-referrer"
              data-testid="item-compare-prices"
              title={m.product_compare_prices_on({ site: comparison.site })}
            >
              <Scale />
              {m.product_compare_prices()}
            </a>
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
      <ProductSizeLink item={item} product={product} />
    </>
  )
}
