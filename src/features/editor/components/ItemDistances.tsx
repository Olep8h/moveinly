import { useMemo } from 'react'
import { clearances } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../state/EditorStoreProvider'
import { itemDistanceMarks } from './itemDistanceMarks'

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

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {itemDistanceMarks(item, around, viewport, getLocale()).map(
        ({ side, isAcross, from, to, middle, text }) => (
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
              style={{ left: middle.x, top: middle.y }}
            >
              {text}
            </span>
          </span>
        ),
      )}
    </div>
  )
}
