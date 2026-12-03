import { alternativesFor, stepFor } from '#/domain'
import { Button } from '#/components/ui/button'
import { ProductPhoto } from '#/features/catalogue/components/ProductPhoto'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { formatPrice } from '#/features/products/price'
import { priceChange } from '../proposalText'
import { PickStatus } from './PickStatus'
import type { ProposalPlace, ProductBox } from '#/domain'
import type { CatalogueCardView } from '#/features/catalogue/remote'

/**
 * Every candidate of a place with its price against the current pick ("+3 500 Kč"), the ones
 * within the budget first; "Use" pins one (mockup A, spec 3C).
 */
export function Alternatives(props: {
  id: string
  placeName: string
  place: ProposalPlace
  /** Every place, for the rest of the set's rounded cost. */
  places: ReadonlyArray<ProposalPlace>
  cards: ReadonlyMap<string, CatalogueCardView>
  picks: { picks: Record<string, string>; total: number }
  budget: number
  currency: 'CZK' | 'EUR'
  onUse: (cardId: string) => void
  onHover: (box: ProductBox | null) => void
}) {
  const locale = getLocale()
  const alternatives = alternativesFor(
    { ...props.picks, feasible: true, minimum: 0, crowded: [], pinBlocked: [] },
    props.places,
    props.place,
    props.budget,
    stepFor(props.currency, props.budget),
  )
  return (
    <div
      id={props.id}
      role="group"
      aria-label={m.room_budget_alternatives({ name: props.placeName })}
      className="bg-accent/40 col-span-full flex flex-col gap-1 rounded-lg p-2"
    >
      <p className="text-muted-foreground flex justify-between px-1 text-xs">
        <span>{m.room_budget_alternatives_heading()}</span>
        <span className="tabular-nums">
          {m.room_budget_alternatives_left({
            amount: formatPrice(
              Math.max(0, props.budget - props.picks.total),
              props.currency,
              locale,
            ),
          })}
        </span>
      </p>
      <ul className="flex flex-col">
        {alternatives.map((alternative, index) => {
          const card = props.cards.get(alternative.candidate.id)
          if (!card) return null
          const change = priceChange(alternative.delta, props.currency, locale)
          return (
            <li
              key={card.id}
              className="flex items-center gap-2 rounded-md p-1"
              onPointerEnter={() => props.onHover(alternative.candidate.box)}
              onPointerLeave={() => props.onHover(null)}
            >
              <ProductPhoto
                src={card.imageUrl}
                index={index}
                className="w-10"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-xs font-medium">
                  {card.name}
                </span>
                <PickStatus status={alternative.candidate.status} />
              </div>
              <div className="flex flex-col items-end text-xs tabular-nums">
                <span
                  className={cn(
                    alternative.delta > 0 && 'text-destructive',
                    alternative.delta < 0 && 'text-fit',
                  )}
                >
                  {alternative.current ? m.room_budget_alt_chosen() : change}
                </span>
                {!alternative.current && !alternative.within && (
                  <span className="text-muted-foreground">
                    {m.room_budget_alt_over()}
                  </span>
                )}
              </div>
              {!alternative.current && (
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={m.room_budget_use_label({
                    name: card.name,
                    change,
                  })}
                  onFocus={() => props.onHover(alternative.candidate.box)}
                  onClick={() => props.onUse(card.id)}
                >
                  {m.room_budget_use()}
                </Button>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
