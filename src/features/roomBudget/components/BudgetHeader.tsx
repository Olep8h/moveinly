import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { MarketLine } from '#/features/catalogue/components/MarketLine'
import { formatArea, polygonArea } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { CatalogueMarket } from '#/features/catalogue/catalogueQuery'
import type { Room } from '#/domain'

/** The panel's title, the room it is for, whose taste and prices it uses, and closing. */
export function BudgetHeader(props: {
  titleId: string
  room: Room
  hasProfile: boolean
  market: CatalogueMarket | null
  here: string
  onClose: () => void
}) {
  const area = formatArea(polygonArea(props.room.points), getLocale())
  return (
    <div className="flex items-start gap-2">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h2 id={props.titleId} className="text-base font-semibold">
          {m.room_budget_title()}
        </h2>
        <p className="flex flex-wrap gap-1.5 text-xs">
          <span className="bg-secondary text-primary rounded-full px-2 py-0.5 font-medium">
            {m.room_budget_room_chip({ name: props.room.name, area })}
          </span>
          {props.hasProfile && (
            <span className="rounded-full border px-2 py-0.5">
              {m.room_budget_by_taste()}
            </span>
          )}
        </p>
        <MarketLine market={props.market} next={props.here} />
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={m.catalogue_close()}
        title={`${m.catalogue_close()} (Esc)`}
        onClick={props.onClose}
      >
        <X />
      </Button>
    </div>
  )
}
