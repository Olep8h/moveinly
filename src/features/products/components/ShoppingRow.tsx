import { Pencil, Trash2 } from 'lucide-react'
import { StruckText } from '#/components/motion/StruckText'
import { Button } from '#/components/ui/button'
import { productImageSrc } from '#/features/catalogue/productImage'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '../price'
import { usePartnerLink } from '../usePartnerLink'
import { shopLinkEvents } from '#/features/events/shopLink'
import type { ShoppingLine } from '#/domain'

/** One product of the shopping list: tick it off, open it in the shop, change or remove it. */
export function ShoppingRow({ line }: { line: ShoppingLine }) {
  const { product, quantity, total, itemIds } = line
  const setProductBought = useEditor((state) => state.setProductBought)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const deleteProduct = useEditor((state) => state.deleteProduct)
  const locale = getLocale()
  const shopLink = usePartnerLink(product.url)
  const photo = productImageSrc(product.imageUrl ?? null)
  const price =
    product.price !== undefined && product.currency !== undefined
      ? formatPrice(product.price, product.currency, locale)
      : null
  return (
    <li
      data-testid="shopping-row"
      className="flex items-center gap-3 border-b py-2.5 last:border-b-0"
    >
      <input
        type="checkbox"
        className="accent-primary size-4 shrink-0"
        aria-label={m.shopping_bought({ name: product.name })}
        checked={product.bought === true}
        onChange={(event) =>
          setProductBought(product.id, event.currentTarget.checked)
        }
      />
      {photo ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="bg-muted size-12 shrink-0 rounded-md border object-contain"
        />
      ) : (
        <span className="bg-muted size-12 shrink-0 rounded-md border" />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {shopLink ? (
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
              shopLink.partner
                ? `${m.product_open_in_shop()} · ${m.product_partner_link()}`
                : m.product_open_in_shop()
            }
            className={`focus-visible:ring-ring truncate rounded-sm text-sm font-medium underline-offset-2 outline-none transition-colors hover:underline focus-visible:ring-2 ${product.bought ? 'text-muted-foreground' : ''}`}
          >
            <StruckText text={product.name} struck={product.bought === true} />
          </a>
        ) : (
          <span
            className={`truncate text-sm font-medium transition-colors ${product.bought ? 'text-muted-foreground' : ''}`}
          >
            <StruckText text={product.name} struck={product.bought === true} />
          </span>
        )}
        <span className="text-muted-foreground truncate text-xs">
          {[
            product.store,
            shopLink?.partner ? m.product_partner_link() : null,
            itemIds.length > 0
              ? m.shopping_on_plan({ count: itemIds.length })
              : m.shopping_not_on_plan(),
            product.note,
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end text-sm tabular-nums">
        <span className="font-medium">
          {total !== null && product.currency !== undefined
            ? formatPrice(total, product.currency, locale)
            : m.product_no_price()}
        </span>
        {quantity > 1 && price && (
          <span className="text-muted-foreground text-xs">
            {m.shopping_quantity({ count: quantity })} {price}
          </span>
        )}
      </div>
      <div className="flex shrink-0">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.shopping_edit({ name: product.name })}
          title={m.shopping_edit({ name: product.name })}
          onClick={() => openProductEditor({ productId: product.id })}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={m.shopping_delete({ name: product.name })}
          title={m.shopping_delete({ name: product.name })}
          onClick={() => deleteProduct(product.id)}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  )
}
