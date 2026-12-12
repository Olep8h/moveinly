import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  ArrowUp,
  ArrowUpToLine,
} from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useItemMove } from './useItemMove'
import { MOVE_STEPS, stepText } from './itemSheetView'
import type { Item, Side } from '#/domain'
import type { MoveDirection } from './itemSheetView'
import type { LucideIcon } from 'lucide-react'

const ARROWS: ReadonlyArray<
  readonly [
    MoveDirection,
    LucideIcon,
    (step: { step: string }) => string,
    string,
  ]
> = [
  ['up', ArrowUp, m.editor_phone_move_up, 'col-start-2 row-start-1'],
  ['left', ArrowLeft, m.editor_phone_move_left, 'col-start-1 row-start-2'],
  ['right', ArrowRight, m.editor_phone_move_right, 'col-start-3 row-start-2'],
  ['down', ArrowDown, m.editor_phone_move_down, 'col-start-2 row-start-2'],
]
const WALLS: ReadonlyArray<readonly [Side, LucideIcon, () => string]> = [
  ['left', ArrowLeftToLine, m.editor_align_flush_left],
  ['top', ArrowUpToLine, m.editor_align_flush_top],
  ['bottom', ArrowDownToLine, m.editor_align_flush_bottom],
  ['right', ArrowRightToLine, m.editor_align_flush_right],
]

/**
 * "Move" in a phone's item sheet (answer 3): drag the piece with a finger, or move it by 1 cm or
 * 10 cm with the arrows, against a wall, or into the middle between two walls (the panel's own
 * Position commands). Each press is one step to undo.
 */
export function ItemMovePanel(props: { item: Item; onDone: () => void }) {
  const move = useItemMove(props.item)
  const locale = getLocale()
  const step = stepText(move.step, locale)
  const icon = 'h-11 w-full'
  return (
    <section aria-label={m.editor_phone_move()} className="flex flex-col gap-3">
      <div className="flex items-end gap-4">
        <div className="grid flex-1 grid-cols-3 grid-rows-2 gap-1">
          {ARROWS.map(([direction, Icon, label, place]) => (
            <Button
              key={direction}
              variant="outline"
              className={`${icon} ${place}`}
              data-testid={`item-move-${direction}`}
              aria-label={label({ step })}
              title={label({ step })}
              onClick={() => move.by(direction)}
            >
              <Icon />
            </Button>
          ))}
        </div>
        <div
          role="group"
          aria-label={m.editor_phone_step_label()}
          className="bg-muted grid shrink-0 grid-rows-2 gap-0.5 rounded-md p-0.5"
        >
          {MOVE_STEPS.map((candidate) => (
            <button
              key={candidate}
              type="button"
              aria-pressed={move.step === candidate}
              className="aria-pressed:bg-card text-muted-foreground aria-pressed:text-foreground focus-visible:ring-ring min-h-10 rounded-sm px-3 text-sm font-medium tabular-nums outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
              onClick={() => move.setStep(candidate)}
            >
              {stepText(candidate, locale)}
            </button>
          ))}
        </div>
      </div>
      {/* One row: four walls, then the two middles, each group under its own heading. */}
      <div className="grid grid-cols-6 gap-x-1 gap-y-1">
        <h3 className="text-muted-foreground col-span-4 text-xs font-medium">
          {m.editor_phone_to_wall()}
        </h3>
        <h3 className="text-muted-foreground col-span-2 text-xs font-medium">
          {m.editor_phone_centre()}
        </h3>
        {WALLS.map(([side, Icon, label]) => (
          <Button
            key={side}
            variant="outline"
            className={icon}
            data-testid={`item-to-wall-${side}`}
            aria-label={label()}
            title={label()}
            onClick={() => move.toWall(side)}
          >
            <Icon />
          </Button>
        ))}
        {(
          [
            ['x', AlignCenterHorizontal, m.editor_align_centre_x],
            ['y', AlignCenterVertical, m.editor_align_centre_y],
          ] as const
        ).map(([axis, Icon, label]) => (
          <Button
            key={axis}
            variant="outline"
            className={icon}
            data-testid={`item-centre-${axis}`}
            aria-label={label()}
            title={label()}
            onClick={() => move.centre(axis)}
          >
            <Icon />
          </Button>
        ))}
      </div>
      <Button className="h-11" onClick={props.onDone}>
        {m.editor_phone_done()}
      </Button>
    </section>
  )
}
