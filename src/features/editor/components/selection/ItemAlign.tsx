import { useId } from 'react'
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
import { ALIGN_MODES, useItemAlign } from '../../hooks/useItemAlign'
import { LengthField } from '../LengthField'
import type { AlignMode, Item, Side } from '#/domain'
import type { LucideIcon } from 'lucide-react'

const DISTANCE_LABEL: Record<Side, () => string> = {
  left: m.editor_align_distance_left,
  right: m.editor_align_distance_right,
  top: m.editor_align_distance_top,
  bottom: m.editor_align_distance_bottom,
}
const SIDES: ReadonlyArray<Side> = ['left', 'right', 'top', 'bottom']
const FLUSH: ReadonlyArray<readonly [Side, LucideIcon, () => string]> = [
  ['left', ArrowLeftToLine, m.editor_align_flush_left],
  ['right', ArrowRightToLine, m.editor_align_flush_right],
  ['top', ArrowUpToLine, m.editor_align_flush_top],
  ['bottom', ArrowDownToLine, m.editor_align_flush_bottom],
]
const SELECT_CLASS =
  'border-input focus-visible:ring-ring h-7 min-w-0 rounded-md border bg-transparent px-1 text-xs outline-none focus-visible:ring-2'

/**
 * Where a piece of furniture stands in its room: in the middle or against a wall with one
 * press, at an exact distance from a wall, or on a line with another piece.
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
  const otherId = useId()
  const modeId = useId()
  return (
    <section
      aria-label={m.editor_align_title()}
      className="flex flex-col gap-1.5 border-t pt-2"
    >
      <h3 className="text-muted-foreground text-xs font-medium">
        {m.editor_align_title()}
      </h3>
      <div className="-mx-1 flex flex-wrap gap-0.5">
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
        {FLUSH.map(([side, Icon, label]) => (
          <Button
            key={side}
            variant="ghost"
            size="icon-sm"
            data-testid={`align-flush-${side}`}
            aria-label={label()}
            title={label()}
            disabled={disabled}
            onClick={() => align.flush(side)}
          >
            <Icon />
          </Button>
        ))}
      </div>
      {SIDES.map((side) => {
        const clearance = align.around[side]
        // No wall on that side: nothing to measure to.
        return clearance ? (
          <LengthField
            key={side}
            label={DISTANCE_LABEL[side]()}
            testId={`align-distance-${side}`}
            valueMm={clearance.distance}
            minMm={0}
            disabled={disabled}
            invalidText={m.editor_align_distance_invalid()}
            onCommit={(distance) => align.setDistance(side, distance)}
          />
        ) : null
      })}
      {align.others.length > 0 && !disabled && (
        <div className="flex flex-col gap-1">
          <label htmlFor={otherId} className="text-xs">
            {m.editor_align_with()}
          </label>
          <select
            id={otherId}
            data-testid="align-with-item"
            value={align.otherId}
            className={SELECT_CLASS}
            onChange={(event) => align.setOtherId(event.currentTarget.value)}
          >
            <option value="">{m.editor_align_with_none()}</option>
            {align.others.map((other) => (
              <option key={other.id} value={other.id}>
                {other.name || m.editor_item_unnamed()}
              </option>
            ))}
          </select>
          {align.otherId !== '' && (
            <div className="flex gap-1">
              <select
                id={modeId}
                aria-label={m.editor_align_mode_label()}
                data-testid="align-with-mode"
                value={align.mode}
                className={`${SELECT_CLASS} flex-1`}
                onChange={(event) =>
                  align.setMode(event.currentTarget.value as AlignMode)
                }
              >
                {ALIGN_MODES.map(([mode, label]) => (
                  <option key={mode} value={mode}>
                    {label()}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="sm"
                data-testid="align-with-apply"
                onClick={() => align.lineUp()}
              >
                {m.editor_align_apply()}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
