import { formatLength, heldSides } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import { MIN_ITEM_SIZE_MM } from '../../state/editorStore'
import { LengthField } from '../LengthField'
import type { Item } from '#/domain'

/**
 * Width, depth and height of an item. A side that follows the item's product is shown and
 * cannot be typed: the field says why (to a screen reader, and as its tooltip).
 */
export function ItemSizes({ item }: { item: Item }) {
  const setItemSize = useEditor((state) => state.setItemSize)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const products = useEditor((state) => state.plan.products)
  // Locked: the size is shown, and cannot be changed.
  const isHeld = item.locked === true
  // Sides that follow the item's product are changed on the product.
  const held = heldSides({ products }, item)
  const heldHint = (side: 'width' | 'depth' | 'height') =>
    held.includes(side) && !isHeld
      ? m.editor_notice_size_from_product()
      : undefined
  const heightInvalid = m.editor_item_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })
  return (
    <>
      <LengthField
        disabled={isHeld || held.includes('width')}
        hint={heldHint('width')}
        label={m.editor_field_width()}
        testId="item-width"
        valueMm={item.width}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(width) => setItemSize(item.id, { width })}
      />
      <LengthField
        disabled={isHeld || held.includes('depth')}
        hint={heldHint('depth')}
        label={m.editor_field_depth()}
        testId="item-depth"
        valueMm={item.depth}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(depth) => setItemSize(item.id, { depth })}
      />
      <LengthField
        disabled={isHeld || held.includes('height')}
        hint={heldHint('height')}
        label={m.editor_field_height()}
        testId="item-height"
        valueMm={item.height}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={heightInvalid}
        onCommit={(height) => setItemSize(item.id, { height })}
      />
    </>
  )
}
