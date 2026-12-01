import { Link } from '@tanstack/react-router'
import { m } from '#/paraglide/messages'
import { pricesForText } from '../marketLine'
import type { CatalogueMarket } from '../catalogueQuery'

/**
 * "Prices for Czechia · Change": whose shops and prices the catalogue shows. The country is
 * chosen on the account page (`focus=country`), which leads back to `next`. Nothing while the
 * market is unknown.
 */
export function MarketLine(props: {
  market: CatalogueMarket | null
  /** Where the account page returns to (this page). */
  next: string
  className?: string
}) {
  if (props.market === null) return null
  return (
    <p className={props.className ?? 'text-muted-foreground text-xs'}>
      {pricesForText(props.market)}
      <span aria-hidden="true"> · </span>
      <Link
        to="/account"
        search={{ next: props.next, focus: 'country' }}
        aria-label={m.catalogue_market_change_label()}
        className="text-primary focus-visible:ring-ring rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2"
      >
        {m.catalogue_market_change()}
      </Link>
    </p>
  )
}
