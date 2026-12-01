import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useItemAlign } from '../../hooks/useItemAlign'
import { LengthField } from '../LengthField'
import type { Item, Side } from '#/domain'
import type { LucideIcon } from 'lucide-react'

const DISTANCE_LABEL: Record<Side, () => string> = {
  left: m.editor_align_distance_left,
  right: m.editor_align_distance_right,
  top: m.editor_align_distance_top,
  bottom: m.editor_align_distance_bottom,
}
const FLUSH: ReadonlyArray<readonly [Side, LucideIcon, () => string]> = [
  ['left', ArrowLeftToLine, m.editor_align_flush_left],
  ['right', ArrowRightToLine, m.editor_align_flush_right],
  ['top', ArrowUpToLine, m.editor_align_flush_top],
  ['bottom', ArrowDownToLine, m.editor_align_flush_bottom],
]

/**
 * Where a piece of furniture stands in its room: in the middle or against a wall with one
 * press, or at an exact distance from a wall. Lining up with another piece is under "More".
 */
export function ItemAlign({
  item,
  disabled = false,
}: {
  item: Item
  /** The item is locked: the distances are shown, nothing moves it. */
  disabled?: boolean
}) {
  const align = useItemAlign(item)
  return (
    <section
      aria-label={m.editor_align_title()}
      className="flex flex-col gap-1.5 border-t pt-2"
    >
      {/* The heading shares its line with the two centring buttons, and each wall's button
          stands by the distance to that wall: the card stays short enough for "More". */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-muted-foreground text-xs font-medium">
          {m.editor_align_title()}
        </h3>
        <div className="-my-1 -mr-1 flex gap-0.5">
          {(
            [
              ['x', AlignCenterHorizontal, m.editor_align_centre_x, 'X'],
              ['y', AlignCenterVertical, m.editor_align_centre_y, 'Y'],
            ] as const
          ).map(([axis, Icon, label, key]) => (
            <Button
              key={axis}
              variant="ghost"
              size="icon-sm"
              data-testid={`align-centre-${axis}`}
              aria-label={label()}
              aria-keyshortcuts={key}
              title={`${label()} (${key})`}
              disabled={disabled}
              onClick={() => align.centre(axis)}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </div>
      <div className="-ml-1 grid grid-cols-2 gap-x-2 gap-y-1.5">
        {FLUSH.map(([side, Icon, label]) => {
          const flush = (
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              data-testid={`align-flush-${side}`}
              aria-label={label()}
              title={label()}
              disabled={disabled}
              onClick={() => align.flush(side)}
            >
              <Icon />
            </Button>
          )
          const clearance = align.around[side]
          // No wall on that side: nothing to measure to, the button is there on its own.
          return clearance ? (
            <LengthField
              key={side}
              leading={flush}
              label={DISTANCE_LABEL[side]()}
              testId={`align-distance-${side}`}
              valueMm={clearance.distance}
              minMm={0}
              disabled={disabled}
              invalidText={m.editor_align_distance_invalid()}
              onCommit={(distance) => align.setDistance(side, distance)}
            />
          ) : (
            <div key={side}>{flush}</div>
          )
        })}
      </div>
    </section>
  )
}
