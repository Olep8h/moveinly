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
import { useId } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { PlaceButton } from './PlaceButton'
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
const WALLS: ReadonlyArray<
  readonly [Side, LucideIcon, () => string, () => string]
> = [
  [
    'left',
    ArrowLeftToLine,
    m.editor_phone_side_left,
    m.editor_align_flush_left,
  ],
  ['top', ArrowUpToLine, m.editor_phone_side_top, m.editor_align_flush_top],
  [
    'bottom',
    ArrowDownToLine,
    m.editor_phone_side_bottom,
    m.editor_align_flush_bottom,
  ],
  [
    'right',
    ArrowRightToLine,
    m.editor_phone_side_right,
    m.editor_align_flush_right,
  ],
]
const CENTRES: ReadonlyArray<
  readonly ['x' | 'y', LucideIcon, () => string, () => string]
> = [
  [
    'x',
    AlignCenterHorizontal,
    m.editor_phone_centre_x,
    m.editor_align_centre_x,
  ],
  ['y', AlignCenterVertical, m.editor_phone_centre_y, m.editor_align_centre_y],
]

/**
 * "Move" in a phone's item sheet (answer 3): drag the piece with a finger, or move it by 1 cm or
 * 10 cm with the arrows, against a wall, or into the middle between two walls (the panel's own
 * Position commands). Each press is one step to undo. "Done" is in the sheet's heading, so the
 * plan keeps the more room (owner's review, 2026-12-13).
 */
export function ItemMovePanel(props: { item: Item }) {
  const move = useItemMove(props.item)
  const locale = getLocale()
  const step = stepText(move.step, locale)
  const wallId = useId()
  const centreId = useId()
  return (
    <section aria-label={m.editor_phone_move()} className="flex flex-col gap-2">
      <div className="flex items-end gap-4">
        <div className="grid flex-1 grid-cols-3 grid-rows-2 gap-1">
          {ARROWS.map(([direction, Icon, label, place]) => (
            <Button
              key={direction}
              variant="outline"
              className={`h-11 w-full ${place}`}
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
      {/* One row: four walls, then the two middles (longer words, wider buttons), each group under
          its own heading. */}
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_repeat(2,minmax(0,1.4fr))] gap-1">
        <h3
          id={wallId}
          className="text-muted-foreground col-span-4 text-xs font-medium"
        >
          {m.editor_phone_to_wall()}
        </h3>
        <h3
          id={centreId}
          className="text-muted-foreground col-span-2 text-xs font-medium whitespace-nowrap"
        >
          {m.editor_phone_centre()}
        </h3>
        {WALLS.map(([side, icon, caption, title]) => (
          <PlaceButton
            key={side}
            groupId={wallId}
            icon={icon}
            caption={caption()}
            title={title()}
            testId={`item-to-wall-${side}`}
            onClick={() => move.toWall(side)}
          />
        ))}
        {CENTRES.map(([axis, icon, caption, title]) => (
          <PlaceButton
            key={axis}
            groupId={centreId}
            icon={icon}
            caption={caption()}
            title={title()}
            testId={`item-centre-${axis}`}
            onClick={() => move.centre(axis)}
          />
        ))}
      </div>
    </section>
  )
}
