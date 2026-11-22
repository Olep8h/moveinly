import { ArrowDownToLine, ArrowUpToLine, Copy, RotateCw } from 'lucide-react'
import { formatLength, heldSides } from '#/domain'
import { Button } from '#/components/ui/button'
import { ItemProduct } from '#/features/products/components/ItemProduct'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import { MIN_ITEM_SIZE_MM } from '../../state/editorStore'
import { LengthField } from '../LengthField'
import type { Item } from '#/domain'
import { ItemAlign } from './ItemAlign'
import { PanelFrame } from './PanelFrame'
import { NameField } from './NameField'
import { ColorField } from './ColorField'
import { ShapeField } from './ShapeField'

export function ItemProperties({ item }: { item: Item }) {
  const setItemSize = useEditor((state) => state.setItemSize)
  const setItemRotation = useEditor((state) => state.setItemRotation)
  const rotateItem = useEditor((state) => state.rotateItem)
  const duplicateItem = useEditor((state) => state.duplicateItem)
  const setItemStacking = useEditor((state) => state.setItemStacking)
  const standItemOn = useEditor((state) => state.standItemOn)
  const renameItem = useEditor((state) => state.renameItem)
  // Locked: its place and size are shown, and cannot be changed.
  const isHeld = item.locked === true
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  // Sides that follow the item's product are changed on the product.
  const products = useEditor((state) => state.plan.products)
  const held = heldSides({ products, ceilingHeight }, item)
  // What the item stands on: it goes where that thing goes.
  const supportName = useEditor((state) => {
    const support = state.plan.items.find((entry) => entry.id === item.standsOn)
    return support ? support.name || m.editor_item_unnamed() : null
  })
  const heightInvalid = m.editor_item_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })

  return (
    <PanelFrame title={m.editor_item_title()}>
      <NameField
        testId="item-name"
        name={item.name}
        onRename={(name) => renameItem(item.id, name)}
      />
      <LengthField
        disabled={isHeld || held.includes('width')}
        label={m.editor_field_width()}
        testId="item-width"
        valueMm={item.width}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(width) => setItemSize(item.id, { width })}
      />
      <LengthField
        disabled={isHeld || held.includes('depth')}
        label={m.editor_field_depth()}
        testId="item-depth"
        valueMm={item.depth}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={m.editor_item_size_invalid()}
        onCommit={(depth) => setItemSize(item.id, { depth })}
      />
      <LengthField
        disabled={isHeld || held.includes('height')}
        label={m.editor_field_height()}
        testId="item-height"
        valueMm={item.height}
        minMm={MIN_ITEM_SIZE_MM}
        invalidText={heightInvalid}
        onCommit={(height) => setItemSize(item.id, { height })}
      />
      {held.length > 0 && !isHeld && (
        <p
          data-testid="item-size-held"
          className="text-muted-foreground text-xs text-pretty"
        >
          {m.editor_notice_size_from_product()}
        </p>
      )}
      <LengthField
        disabled={isHeld}
        label={m.editor_field_elevation()}
        testId="item-elevation"
        valueMm={item.elevation}
        minMm={0}
        invalidText={heightInvalid}
        onCommit={(elevation) => setItemSize(item.id, { elevation })}
      />
      {supportName !== null && (
        <p
          data-testid="item-stands-on"
          className="text-muted-foreground text-xs"
        >
          {m.editor_item_stands_on({ name: supportName })}
        </p>
      )}
      <LengthField
        disabled={isHeld}
        label={m.editor_field_clearance_under()}
        testId="item-clearance"
        valueMm={item.clearanceUnder ?? 0}
        minMm={0}
        invalidText={m.editor_item_clearance_invalid()}
        onCommit={(clearanceUnder) =>
          setItemStacking(item.id, { clearanceUnder })
        }
      />
      <LengthField
        disabled={isHeld}
        kind="angle"
        label={m.editor_field_rotation()}
        testId="item-rotation"
        valueMm={item.rotation}
        invalidText={m.editor_item_rotation_invalid()}
        onCommit={(degrees) => setItemRotation(item.id, degrees)}
      />
      <ShapeField item={item} />
      <ColorField itemId={item.id} color={item.color} />
      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          data-testid="item-ignore-overlap"
          className="accent-primary size-3.5"
          checked={item.ignoreOverlap === true}
          onChange={(event) =>
            setItemStacking(item.id, {
              ignoreOverlap: event.currentTarget.checked,
            })
          }
        />
        {m.editor_item_ignore_overlap()}
      </label>
      <ItemAlign item={item} disabled={isHeld} />
      <ItemProduct item={item} />
      <div className="-mx-2 flex flex-col border-t pt-1">
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => standItemOn(item.id)}
        >
          <ArrowUpToLine />
          {m.editor_item_stand_on()}
        </Button>
        {item.elevation > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="justify-start"
            onClick={() => setItemSize(item.id, { elevation: 0 })}
          >
            <ArrowDownToLine />
            {m.editor_item_to_floor()}
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => rotateItem(item.id, 90)}
        >
          <RotateCw />
          {m.editor_item_rotate_90()}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="justify-start"
          onClick={() => duplicateItem(item.id)}
        >
          <Copy />
          {m.editor_item_duplicate()}
        </Button>
      </div>
    </PanelFrame>
  )
}
