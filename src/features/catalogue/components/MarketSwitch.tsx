import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { CatalogueMarket } from '../catalogueQuery'

const MARKETS: CatalogueMarket[] = ['cz', 'sk']

/** Which country's shops to search; the choice is kept in the account. */
export function MarketSwitch(props: {
  market: CatalogueMarket | null
  onChoose: (market: CatalogueMarket) => void
}) {
  return (
    <div
      role="group"
      aria-label={m.catalogue_market_label()}
      className="bg-accent flex rounded-lg p-0.5"
    >
      {MARKETS.map((market) => (
        <button
          key={market}
          type="button"
          aria-pressed={props.market === market}
          onClick={() => props.onChoose(market)}
          className={cn(
            'focus-visible:ring-ring rounded-md px-2.5 py-1 text-xs uppercase outline-none focus-visible:ring-2',
            props.market === market
              ? 'bg-card font-medium shadow-xs'
              : 'text-muted-foreground',
          )}
        >
          {market}
        </button>
      ))}
    </div>
  )
}
