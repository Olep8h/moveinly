// The catalogue's line about the country of its prices ("Prices for Czechia · Change").
import { m } from '#/paraglide/messages'
import type { CatalogueMarket } from './catalogueQuery'

/** The country of a market, in the page's language. */
export function marketName(market: CatalogueMarket): string {
  return market === 'sk' ? m.catalogue_market_sk() : m.catalogue_market_cz()
}

/** "Prices for Czechia". */
export function pricesForText(market: CatalogueMarket): string {
  return m.catalogue_prices_for({ country: marketName(market) })
}

/** The currency of a market's prices. */
export function marketCurrency(market: CatalogueMarket): 'CZK' | 'EUR' {
  return market === 'sk' ? 'EUR' : 'CZK'
}
