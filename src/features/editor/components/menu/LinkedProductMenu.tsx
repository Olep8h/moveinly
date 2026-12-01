import {
  ArrowLeftRight,
  Link2Off,
  Pencil,
  Scale,
  ShoppingCart,
} from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { useProductMenu } from '#/features/products/useProductMenu'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Item, Product } from '#/domain'

/** "Product ›" in the context menu of an item that has one: the same actions as the card's product block. */
export function LinkedProductMenu({
  item,
  product,
}: {
  item: Item
  product: Product
}) {
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const menu = useProductMenu(item, product)
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <ShoppingCart />
        {m.product_item_title()}
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        <ContextMenuItem
          onSelect={() => openProductEditor({ productId: product.id })}
        >
          <Pencil />
          {m.product_item_edit()}
          <ContextMenuShortcut>B</ContextMenuShortcut>
        </ContextMenuItem>
        {menu.comparison && (
          <ContextMenuItem asChild>
            <a
              href={menu.comparison.url}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              title={m.product_compare_prices_on({
                site: menu.comparison.site,
              })}
            >
              <Scale />
              {m.product_compare_prices()}
            </a>
          </ContextMenuItem>
        )}
        {menu.canSwap && (
          <ContextMenuItem onSelect={menu.swap}>
            <ArrowLeftRight />
            {m.product_item_swap_sides()}
          </ContextMenuItem>
        )}
        <ContextMenuItem onSelect={menu.unlink}>
          <Link2Off />
          {m.product_item_unlink()}
        </ContextMenuItem>
      </ContextMenuSubContent>
    </ContextMenuSub>
  )
}
