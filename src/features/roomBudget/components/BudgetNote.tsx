import { Button } from '#/components/ui/button'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { leaveOutText } from '../proposalText'
import type { ProposalNote } from '../proposalTypes'

/**
 * Why the set cannot be applied as it is, and the ways out: the budget is too small (raise it,
 * or leave the lightest places out), or a pick took it over (rebalance the rest, or raise it).
 * Nothing changes without a click (spec 3C).
 */
export function BudgetNote(props: {
  note: ProposalNote
  currency: string
  spent: number
  onRaise: (amount: number) => void
  onLeaveOut: (itemIds: string[]) => void
  onRebalance: () => void
}) {
  const { note } = props
  const locale = getLocale()
  const price = (minor: number) => formatPrice(minor, props.currency, locale)
  return (
    <div
      role="status"
      className="bg-snug/10 flex flex-col gap-2 rounded-lg px-3 py-2.5 text-xs text-pretty"
    >
      {note.kind === 'too-small' ? (
        <>
          <p>{m.room_budget_too_small({ amount: price(note.minimum) })}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => props.onRaise(note.minimum)}
            >
              {m.room_budget_raise_to({ amount: price(note.minimum) })}
            </Button>
            {note.leaveOut.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  props.onLeaveOut(note.leaveOut.map((entry) => entry.itemId))
                }
              >
                {leaveOutText(
                  note.leaveOut.map((entry) => entry.name),
                  locale,
                )}
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p>{m.room_budget_over_note({ amount: price(note.by) })}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={props.onRebalance}>
              {m.room_budget_rebalance()}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => props.onRaise(props.spent)}
            >
              {m.room_budget_raise_budget_to({ amount: price(props.spent) })}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
