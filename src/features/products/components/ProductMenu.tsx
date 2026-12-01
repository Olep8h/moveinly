import { ArrowLeftRight, Ellipsis, Link2Off, Scale } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { m } from '#/paraglide/messages'
import { useProductMenu } from '../useProductMenu'
import type { Item, Product } from '#/domain'

/** ⋯ beside an item's product: comparing prices, swapping width and depth, unlinking. */
export function ProductMenu({
  item,
  product,
}: {
  item: Item
  product: Product
}) {
  const menu = useProductMenu(item, product)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-my-1 shrink-0"
          data-testid="item-product-menu"
          aria-label={m.product_actions()}
          title={m.product_actions()}
        >
          <Ellipsis />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {menu.comparison && (
          <DropdownMenuItem asChild>
            <a
              href={menu.comparison.url}
              target="_blank"
              rel="noopener noreferrer"
              // The comparison site is not told which page of ours sent the visitor.
              referrerPolicy="no-referrer"
              data-testid="item-compare-prices"
              title={m.product_compare_prices_on({
                site: menu.comparison.site,
              })}
            >
              <Scale />
              {m.product_compare_prices()}
            </a>
          </DropdownMenuItem>
        )}
        {menu.canSwap && (
          <DropdownMenuItem
            data-testid="item-swap-product-sides"
            onSelect={menu.swap}
          >
            <ArrowLeftRight />
            {m.product_item_swap_sides()}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          data-testid="item-unlink-product"
          onSelect={menu.unlink}
        >
          <Link2Off />
          {m.product_item_unlink()}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
