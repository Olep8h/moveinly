import { useId } from 'react'
import { ArrowLeftRight } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useProductSizeLink } from '../useProductSizeLink'
import type { Item, Product } from '#/domain'

/**
 * "Size as the product": with it on, the item on the plan is as wide, deep and tall as the
 * shop says the product is, so the plan shows whether the real thing fits.
 */
export function ProductSizeLink({
  item,
  product,
}: {
  item: Item
  product: Product
}) {
  const link = useProductSizeLink(item, product)
  const noteId = useId()
  const isDisabled = !link.hasSize || link.isLocked
  const note = !link.hasSize
    ? m.product_item_size_link_none()
    : link.isLocked
      ? m.product_item_size_link_locked()
      : link.isOn
        ? m.product_item_size_link_on({ size: link.sizeWithProduct })
        : link.wouldChange
          ? m.product_item_size_link_change({
              from: link.sizeNow,
              to: link.sizeWithProduct,
            })
          : null
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-xs has-disabled:opacity-60">
        <input
          type="checkbox"
          data-testid="item-size-from-product"
          className="accent-primary size-3.5"
          checked={link.isOn}
          disabled={isDisabled}
          aria-describedby={note === null ? undefined : noteId}
          onChange={() => link.toggle()}
        />
        {m.product_item_size_link()}
      </label>
      {note !== null && (
        <p
          id={noteId}
          data-testid="item-size-link-note"
          className="text-muted-foreground text-xs text-pretty"
        >
          {note}
        </p>
      )}
      {link.doesNotFit && (
        <p role="status" className="text-destructive text-xs text-pretty">
          {m.product_item_does_not_fit()}
        </p>
      )}
      {link.isTooTall && (
        <p role="status" className="text-destructive text-xs text-pretty">
          {m.product_item_too_tall()}
        </p>
      )}
      {link.isOn && link.canSwap && !link.isLocked && (
        <Button
          variant="ghost"
          size="sm"
          className="-mx-2 justify-start"
          data-testid="item-swap-product-sides"
          onClick={() => link.swap()}
        >
          <ArrowLeftRight />
          {m.product_item_swap_sides()}
        </Button>
      )}
    </div>
  )
}
