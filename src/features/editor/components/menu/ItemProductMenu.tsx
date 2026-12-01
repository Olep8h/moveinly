import { ShoppingCart } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuShortcut,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { LinkedProductMenu } from './LinkedProductMenu'

/**
 * The item's product in the context menu: "Product…" (B) to add one; with a product, a
 * submenu that also compares prices, swaps its width and depth and unlinks it.
 */
export function ItemProductMenu({ id }: { id: string }) {
  const item = useEditor((state) =>
    state.plan.items.find((entry) => entry.id === id),
  )
  const product = useEditor((state) =>
    state.plan.products.find((entry) => entry.id === item?.productId),
  )
  const openProductEditor = useEditor((state) => state.openProductEditor)
  if (item && product)
    return <LinkedProductMenu item={item} product={product} />
  return (
    <ContextMenuItem onSelect={() => openProductEditor({ itemId: id })}>
      <ShoppingCart />
      {m.editor_item_product()}
      <ContextMenuShortcut>B</ContextMenuShortcut>
    </ContextMenuItem>
  )
}
