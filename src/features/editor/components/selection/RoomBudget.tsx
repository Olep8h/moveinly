import { useId } from 'react'
import { PiggyBank, Sofa } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { Room } from '#/domain'
import { useRoomBudgetSummary } from './useRoomBudgetSummary'

/** Marks the card's way into "Furnish within a budget": closing the panel focuses it again. */
export const ROOM_BUDGET_TRIGGER_ATTRIBUTE = 'data-room-budget-trigger'

/**
 * A room's budget in its card: "Set a budget" while it has none; else the budget, what the room's
 * furniture costs (chosen, bought, to buy) and "Furnish within a budget".
 */
export function RoomBudget({ room }: { room: Room }) {
  const { lines, open } = useRoomBudgetSummary(room)
  const headingId = useId()
  const reasonId = useId()
  const trigger = { [ROOM_BUDGET_TRIGGER_ATTRIBUTE]: room.id }
  if (lines.budget === null)
    return (
      <Button
        variant="secondary"
        size="sm"
        data-testid="room-budget-set"
        {...trigger}
        onClick={open}
      >
        <PiggyBank />
        {m.editor_room_budget_set()}
      </Button>
    )
  const hasPlaces = lines.placeCount > 0
  return (
    <section
      aria-labelledby={headingId}
      data-testid="room-budget"
      className="flex flex-col gap-1.5 border-t pt-2 text-xs"
    >
      <h3 id={headingId} className="text-sm font-semibold">
        {m.editor_room_budget_title()}
      </h3>
      <p className="tabular-nums">{lines.budget}</p>
      {lines.sums.map((line) => (
        <p key={line} className="text-muted-foreground tabular-nums">
          {line}
        </p>
      ))}
      {lines.notes.length > 0 && (
        <p className="text-muted-foreground">{lines.notes.join(' · ')}</p>
      )}
      <Button
        variant="secondary"
        size="sm"
        aria-keyshortcuts="K"
        disabled={!hasPlaces}
        aria-describedby={hasPlaces ? undefined : reasonId}
        {...trigger}
        onClick={open}
      >
        <Sofa />
        {m.editor_room_budget_furnish()}
        <kbd className="text-muted-foreground ml-auto font-sans text-xs">K</kbd>
      </Button>
      {!hasPlaces && (
        <p id={reasonId} className="text-muted-foreground text-pretty">
          {m.editor_room_budget_no_places()}
        </p>
      )}
    </section>
  )
}
