import { Button } from '#/components/ui/button'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { RoomProposalView } from '../proposalTypes'

/** The whole room with what is chosen (per currency, O1, O6), "Apply all (N)" and Cancel. */
export function ProposalFooter(props: {
  view: RoomProposalView
  onApply: () => void
  onCancel: () => void
}) {
  const locale = getLocale()
  const { view } = props
  return (
    <div className="flex flex-col gap-2 border-t px-5 py-3">
      {view.wholeRoom.length > 0 && (
        <div className="flex justify-between gap-2 text-xs">
          <span className="text-muted-foreground">
            {m.room_budget_whole_room()}
          </span>
          <span className="flex flex-col items-end font-semibold tabular-nums">
            {view.wholeRoom.map((line) => (
              <span key={line.currency}>
                {formatPrice(line.total, line.currency, locale)}
              </span>
            ))}
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!view.isEmpty && (
          <Button disabled={!view.canApply} onClick={props.onApply}>
            {m.room_budget_apply({ count: view.choices.length })}
          </Button>
        )}
        <Button variant="secondary" onClick={props.onCancel}>
          {m.room_budget_cancel()}
        </Button>
        {!view.isEmpty && (
          <span className="text-muted-foreground text-xs">
            {m.room_budget_one_step()}
          </span>
        )}
      </div>
    </div>
  )
}
