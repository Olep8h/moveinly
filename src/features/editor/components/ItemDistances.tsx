import { useMemo } from 'react'
import {
  boundingBox,
  clearances,
  formatLength,
  itemPolygon,
  mmToPx,
} from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import type { Side } from '#/domain'

/** A distance shorter than this on screen is not written out: there is no room for the number. */
const MIN_LABELLED_PX = 34

const SIDES: ReadonlyArray<Side> = ['left', 'right', 'top', 'bottom']

/**
 * How far the selected piece of furniture is from the wall on each of its sides, written
 * on the plan between the two: the number a person checks before buying.
 */
export function ItemDistances() {
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const around = useMemo(
    () => (item ? clearances(plan, item) : null),
    [plan, item],
  )
  if (!item || !around) return null
  const box = boundingBox(itemPolygon(item))
  if (!box) return null
  const locale = getLocale()

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {SIDES.map((side) => {
        const clearance = around[side]
        if (!clearance || clearance.distance * viewport.scale < MIN_LABELLED_PX)
          return null
        const isAcross = side === 'left' || side === 'right'
        // From the middle of the item's side to the wall it faces.
        const from = mmToPx(
          isAcross
            ? { x: side === 'left' ? box.minX : box.maxX, y: item.y }
            : { x: item.x, y: side === 'top' ? box.minY : box.maxY },
          viewport,
        )
        const to = mmToPx(
          isAcross
            ? { x: clearance.at, y: item.y }
            : { x: item.x, y: clearance.at },
          viewport,
        )
        return (
          <span key={side}>
            <span
              className="bg-primary/50 absolute"
              style={
                isAcross
                  ? {
                      left: Math.min(from.x, to.x),
                      top: from.y,
                      width: Math.abs(to.x - from.x),
                      height: 1,
                    }
                  : {
                      left: from.x,
                      top: Math.min(from.y, to.y),
                      width: 1,
                      height: Math.abs(to.y - from.y),
                    }
              }
            />
            <span
              data-testid={`item-distance-${side}`}
              className="bg-card text-muted-foreground absolute -translate-x-1/2 -translate-y-1/2 rounded-sm px-1 text-[11px] leading-4 tabular-nums"
              style={{ left: (from.x + to.x) / 2, top: (from.y + to.y) / 2 }}
            >
              {formatLength(clearance.distance, { unit: 'cm', locale })}
            </span>
          </span>
        )
      })}
    </div>
  )
}
