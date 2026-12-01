// The partner shops of the catalogue: their market, currency, feed format, the environment
// variable that holds the feed's address, and whether missing sizes are read from their pages.
import type { Currency, Market, ShopId } from './types'

export interface Shop {
  id: ShopId
  market: Market
  currency: Currency
  format: 'google' | 'heureka'
  /** The element each product is in: `entry` in Atom, `item` in RSS, `SHOPITEM` in Heureka. */
  entryTag: 'entry' | 'item' | 'SHOPITEM'
  /** The environment variable with the feed's address (a GitHub Actions variable or secret). */
  feedEnv: string
  /** Missing sizes are read from the product's page (allowed by eHUB for Bonami, 2026-11-27). */
  pageSizes: boolean
  /**
   * Another shop that sells the same products under the same numbers (Bonami.cz for Bonami.sk):
   * sizes read from its pages are used, and this shop's own pages are not read.
   */
  pagesOf?: ShopId
  /** The unit of a size the feed gives as a bare number ("180"); such a size is not read without it. */
  bareUnit?: 'cm'
  /**
   * Whether the shop's price before a sale is shown. `hide` for a shop that marks nearly everything
   * as discounted all the time (decision of 2026-11-30: checked on 2-3 December).
   */
  oldPrice: 'show' | 'hide'
}

export const SHOPS: readonly Shop[] = [
  {
    id: 'bonami-cz',
    market: 'cz',
    currency: 'CZK',
    format: 'google',
    entryTag: 'entry',
    feedEnv: 'FEED_BONAMI_CZ',
    oldPrice: 'show',
    pageSizes: true,
  },
  {
    id: 'bonami-sk',
    market: 'sk',
    currency: 'EUR',
    format: 'google',
    entryTag: 'entry',
    feedEnv: 'FEED_BONAMI_SK',
    // Bonami.sk is Bonami.cz in Slovak: same product numbers, same sizes (checked on all
    // 25 273 shared products, 2026-11-27). Its pages are not read twice.
    oldPrice: 'show',
    pageSizes: false,
    pagesOf: 'bonami-cz',
  },
  {
    id: 'nejlevnejsinabytek-cz',
    market: 'cz',
    currency: 'CZK',
    format: 'heureka',
    entryTag: 'SHOPITEM',
    feedEnv: 'FEED_NEJLEVNEJSINABYTEK_CZ',
    oldPrice: 'show',
    pageSizes: false,
  },
  {
    id: 'kondela-cz',
    market: 'cz',
    currency: 'CZK',
    format: 'heureka',
    entryTag: 'SHOPITEM',
    feedEnv: 'FEED_KONDELA_CZ',
    oldPrice: 'show',
    pageSizes: false,
  },
  {
    id: 'kondela-sk',
    market: 'sk',
    currency: 'EUR',
    format: 'heureka',
    entryTag: 'SHOPITEM',
    feedEnv: 'FEED_KONDELA_SK',
    oldPrice: 'show',
    pageSizes: false,
  },
  {
    id: 'tvojregal-sk',
    market: 'sk',
    currency: 'EUR',
    format: 'heureka',
    entryTag: 'SHOPITEM',
    feedEnv: 'FEED_TVOJREGAL_SK',
    oldPrice: 'show',
    pageSizes: false,
    bareUnit: 'cm',
  },
]

/** Whether the shop's price before a sale is hidden (`oldPrice: 'hide'`). */
export function hidesOldPrice(shop: ShopId): boolean {
  return SHOPS.some((known) => known.id === shop && known.oldPrice === 'hide')
}
