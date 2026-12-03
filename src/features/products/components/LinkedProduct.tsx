import { ExternalLink, Pencil } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import { FindInCatalogue } from './FindInCatalogue'
import { ProductMenu } from './ProductMenu'
import { ProductSizeLink } from './ProductSizeLink'
import { usePartnerLink } from '../usePartnerLink'
import { shopLinkEvents } from '#/features/events/shopLink'
import type { Item, Product } from '#/domain'

/** The product an item is: what it costs, the way to the shop, and what can be done with the link between the two (the rarer under ⋯). */
export function LinkedProduct({
  item,
  product,
}: {
  item: Item
  product: Product
}) {
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const shopLink = usePartnerLink(product.url)
  return (
    <>
      <div className="flex items-start justify-between gap-1">
        <p
          data-testid="item-product-name"
          className="min-w-0 text-sm font-medium text-pretty"
        >
          {product.name}
        </p>
        <ProductMenu item={item} product={product} />
      </div>
      <p className="text-muted-foreground text-xs">
        {product.price !== undefined && product.currency !== undefined
          ? formatPrice(product.price, product.currency, getLocale())
          : m.product_no_price()}
        {product.store ? ` · ${product.store}` : ''}
      </p>
      <div className="-mx-2 flex flex-col">
        {shopLink && (
          <Button variant="ghost" size="sm" className="justify-start" asChild>
            <a
              href={shopLink.href}
              {...shopLinkEvents}
              target="_blank"
              rel={
                shopLink.partner
                  ? 'sponsored noopener noreferrer'
                  : 'noopener noreferrer'
              }
              title={
                shopLink.partner ? m.product_partner_link_hint() : undefined
              }
            >
              <ExternalLink />
              {m.product_open_in_shop()}
              {shopLink.partner && (
                <span className="text-muted-foreground ml-auto text-xs font-normal">
                  {m.product_partner_link()}
                </span>
              )}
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
        <FindInCatalogue item={item} another />
      </div>
      <ProductSizeLink item={item} product={product} />
    </>
  )
}
