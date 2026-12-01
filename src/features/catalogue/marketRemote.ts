// The catalogue's market the account chose, over the app's own server (`/api/catalogue/market`).
import type { CatalogueMarket } from './catalogueQuery'

/** A reading: the account's choice (null: none yet) and the market of the visitor's country. */
export interface MarketAnswer {
  market: CatalogueMarket | null
  visitorMarket: CatalogueMarket
}

const marketOrNull = (value: unknown): CatalogueMarket | null =>
  value === 'cz' || value === 'sk' ? value : null

/** The server's answer; anything it does not say is no choice, and Czechia for the visitor. */
export function marketAnswerOf(json: unknown): MarketAnswer {
  const body =
    typeof json === 'object' && json !== null
      ? (json as { market?: unknown; visitorMarket?: unknown })
      : {}
  return {
    market: marketOrNull(body.market),
    visitorMarket: marketOrNull(body.visitorMarket) ?? 'cz',
  }
}

/** The account's market requests; each names the account it is for. They reject when the server says no. */
export function catalogueMarketOf(ownerId: string) {
  const ask = async (
    method: 'GET' | 'PUT' | 'DELETE',
    market?: CatalogueMarket,
  ): Promise<MarketAnswer> => {
    const response = await fetch('/api/catalogue/market', {
      method,
      credentials: 'same-origin',
      headers: {
        'x-owner-id': ownerId,
        ...(market === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: market === undefined ? undefined : JSON.stringify({ market }),
    })
    if (!response.ok) throw new Error(`market: ${response.status}`)
    return marketAnswerOf(await response.json())
  }
  return {
    /** The choice and the visitor's market. */
    read: () => ask('GET'),
    /** The choice only (null: none). */
    get: async () => (await ask('GET')).market,
    set: async (market: CatalogueMarket) => (await ask('PUT', market)).market,
    async remove(): Promise<void> {
      await ask('DELETE')
    },
  }
}
