import { ArrowUpToLine } from 'lucide-react'
import { formatLength } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import { LengthField } from '../LengthField'
import { ItemLineUp } from './ItemLineUp'
import { ShapeField } from './ShapeField'
import type { Item } from '#/domain'

/** What "More" holds for an item. "Put on the floor" is 0 in "Above floor" (and in the menu). */
export function ItemMoreFields({ item }: { item: Item }) {
  const setItemSize = useEditor((state) => state.setItemSize)
  const setItemStacking = useEditor((state) => state.setItemStacking)
  const standItemOn = useEditor((state) => state.standItemOn)
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  // What the item stands on: it goes where that thing goes.
  const supportName = useEditor((state) => {
    const support = state.plan.items.find((entry) => entry.id === item.standsOn)
    return support ? support.name || m.editor_item_unnamed() : null
  })
  // Locked: its place is shown, and cannot be changed.
  const isHeld = item.locked === true
  const heightInvalid = m.editor_item_height_invalid({
    ceiling: formatLength(ceilingHeight, { unit: 'cm', locale: getLocale() }),
  })
  return (
    <>
      <ShapeField item={item} />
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
      {!isHeld && <ItemLineUp item={item} />}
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
      <Button
        variant="ghost"
        size="sm"
        className="-mx-2 justify-start"
        onClick={() => standItemOn(item.id)}
      >
        <ArrowUpToLine />
        {m.editor_item_stand_on()}
      </Button>
    </>
  )
}
