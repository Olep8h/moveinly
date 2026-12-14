import { ExternalLink, Plus, Search } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { catalogueKindsFor } from '#/domain'
import { FINDER_TRIGGER_ATTRIBUTE } from '#/features/catalogue/finderFocus'
import { productImageSrc } from '#/features/catalogue/productImage'
import { useFinderWarmUp } from '#/features/catalogue/useFinderWarmUp'
import { shopLinkEvents } from '#/features/events/shopLink'
import { formatPrice } from '#/features/products/price'
import { usePartnerLink } from '#/features/products/usePartnerLink'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import type { Item } from '#/domain'

/**
 * The product in a phone's item sheet: its picture, name, price and shop link, and "Change
 * product" (the catalogue's finder); without one, "Find in catalogue" and "Add a product by link".
 */
export function ItemSheetProduct({ item }: { item: Item }) {
  const product = useEditor((state) =>
    state.plan.products.find((entry) => entry.id === item.productId),
  )
  const openFinder = useEditor((state) => state.openCatalogueFinder)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const shopLink = usePartnerLink(product?.url)
  const hasKind = catalogueKindsFor(item.kind).length > 0
  useFinderWarmUp(hasKind)
  const finder = (
    <Button
      variant={product ? 'outline' : 'secondary'}
      className="h-11"
      disabled={!hasKind}
      data-testid="item-sheet-finder"
      {...{ [FINDER_TRIGGER_ATTRIBUTE]: item.id }}
      onClick={() => openFinder(item.id)}
    >
      <Search />
      {product ? m.editor_phone_change_product() : m.catalogue_find()}
    </Button>
  )
  if (!product)
    return (
      <div className="grid grid-cols-2 gap-2">
        {finder}
        <Button
          variant="outline"
          className="h-11"
          data-testid="item-sheet-add-link"
          onClick={() => openProductEditor({ itemId: item.id })}
        >
          <Plus />
          {m.editor_phone_add_by_link()}
        </Button>
      </div>
    )
  const photo = productImageSrc(product.imageUrl ?? null)
  const price =
    product.price !== undefined && product.currency !== undefined
      ? formatPrice(product.price, product.currency, getLocale())
      : m.product_no_price()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {photo ? (
          <img
            src={photo}
            alt=""
            referrerPolicy="no-referrer"
            className="bg-muted size-14 shrink-0 rounded-md border object-contain"
          />
        ) : (
          <span className="bg-muted size-14 shrink-0 rounded-md border" />
        )}
        <div className="min-w-0 flex-1">
          <p
            data-testid="item-sheet-product"
            className="line-clamp-2 text-sm font-medium text-pretty"
          >
            {product.name}
          </p>
          <p className="text-muted-foreground text-sm tabular-nums">
            {price}
            {product.store ? ` · ${product.store}` : ''}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {finder}
        {shopLink && (
          <Button variant="outline" className="h-11" asChild>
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
              {m.editor_phone_shop()}
            </a>
          </Button>
        )}
      </div>
      {shopLink?.partner && (
        <p className="text-muted-foreground text-right text-xs">
          {m.product_partner_link()}
        </p>
      )}
    </div>
  )
}
