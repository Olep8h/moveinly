// The catalogue search over the app's own server (`POST /api/catalogue`). Every request names
// the account it is for (`x-owner-id`): when someone else has signed in meanwhile, the server
// does nothing and the call rejects with `other-user`.
import type { CatalogueCard } from '#/server/catalogue/search'
import type { CatalogueMarket, CatalogueSearchBody } from './catalogueQuery'

/** A card as the browser gets it: what it shows, plus the partner link to the shop. */
export type CatalogueCardView = CatalogueCard & {
  affiliateUrl: string
  /** The person's taste profile clearly lifts this product (`matchesStyle`); false without a profile. */
  matchesStyle: boolean
}

export interface CataloguePage {
  /** The market the server searched. */
  market: CatalogueMarket
  results: CatalogueCardView[]
  /** The next page's cursor; null on the last page. */
  nextCursor: string | null
}

export type CatalogueUnavailableReason =
  'signed-out' | 'other-user' | 'too-many' | 'invalid' | 'unavailable'

/** The server answered, but not with results (or did not answer at all). */
export class CatalogueUnavailable extends Error {
  readonly reason: CatalogueUnavailableReason
  constructor(reason: CatalogueUnavailableReason) {
    super(`The catalogue is not available: ${reason}`)
    this.name = 'CatalogueUnavailable'
    this.reason = reason
  }
}

const REASONS: Record<number, CatalogueUnavailableReason> = {
  400: 'invalid',
  401: 'signed-out',
  409: 'other-user',
  // A body over the limit is a query the browser should not have built.
  413: 'invalid',
  429: 'too-many',
}

interface Answer {
  status?: unknown
  market?: unknown
  results?: unknown
  nextCursor?: unknown
}

/** One page of results for `ownerId`. */
export async function searchCatalogue(
  ownerId: string,
  body: CatalogueSearchBody,
  signal?: AbortSignal,
): Promise<CataloguePage> {
  let response: Response
  try {
    response = await fetch('/api/catalogue', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'x-owner-id': ownerId, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new CatalogueUnavailable('unavailable')
  }
  if (!response.ok)
    throw new CatalogueUnavailable(REASONS[response.status] ?? 'unavailable')
  const json = (await response.json().catch(() => null)) as Answer | null
  if (
    json?.status !== 'ok' ||
    (json.market !== 'cz' && json.market !== 'sk') ||
    !Array.isArray(json.results)
  )
    throw new CatalogueUnavailable('unavailable')
  return {
    market: json.market,
    results: json.results as CatalogueCardView[],
    nextCursor: typeof json.nextCursor === 'string' ? json.nextCursor : null,
  }
}
