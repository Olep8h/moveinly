// The catalogue search over the app's own server (`POST /api/catalogue`). Every request names
// the account it is for (`x-owner-id`): when someone else has signed in meanwhile, the server
// does nothing and the call rejects with `other-user`.
import { z } from 'zod'
import { MATERIAL_IDS, PALETTE_IDS } from '#/domain'
import type { CatalogueCard } from '#/server/catalogue/search'
import type { CatalogueMarket, CatalogueSearchBody } from './catalogueQuery'

/** A card as the browser gets it: what it shows, plus the partner link to the shop. */
export type CatalogueCardView = CatalogueCard & {
  affiliateUrl: string
  /** The person's taste profile clearly lifts this product (`matchesStyle`); false without a profile. */
  matchesStyle: boolean
  /** The taste match, 0-1 to two places, for the room budget's set (O4); null without a profile. */
  score: number | null
}

const side = z.number().int().nonnegative().nullable()

/**
 * A card as the browser accepts it (review of 2026-11-30: every external input is checked at
 * the boundary). What it does not know is dropped; a card that does not parse is left out.
 */
export const cardSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  shop: z.enum([
    'bonami-cz',
    'bonami-sk',
    'nejlevnejsinabytek-cz',
    'kondela-cz',
    'kondela-sk',
    'tvojregal-sk',
  ]),
  url: z.string(),
  imageUrl: z.string().nullable(),
  price: z.number().int().nonnegative(),
  oldPrice: z.number().int().nonnegative().nullable(),
  currency: z.enum(['CZK', 'EUR']),
  available: z.boolean(),
  kind: z.string(),
  width: side,
  depth: side,
  height: side,
  unknownSides: z.array(z.enum(['width', 'depth', 'height'])),
  tier: z.union([z.literal(1), z.literal(2)]).nullable(),
  variantCount: z.number().int().positive(),
  // Answers from before these fields (and older mocks) still parse.
  seats: z.number().int().positive().nullable().default(null),
  seatsSource: z.enum(['feed', 'size']).nullable().default(null),
  mattressWidth: side.default(null),
  // What the product looks like, for the 3D view. A tag this page does not know costs the tag,
  // not the card.
  palette: z.enum(PALETTE_IDS).nullable().catch(null),
  materials: z.array(z.enum(MATERIAL_IDS)).max(MATERIAL_IDS.length).catch([]),
  affiliateUrl: z.string(),
  matchesStyle: z.boolean(),
  // Answers from before the room budget have no score: read as "no profile".
  score: z.number().min(0).max(1).nullable().default(null),
}) satisfies z.ZodType<CatalogueCardView>

export interface CataloguePage {
  /** The market the server searched. */
  market: CatalogueMarket
  results: CatalogueCardView[]
  /** The next page's cursor; null on the last page. */
  nextCursor: string | null
}

export type CatalogueUnavailableReason =
  | 'signed-out'
  | 'other-user'
  | 'too-many'
  | 'invalid'
  | 'unavailable'
  /** The product asked for is no longer in the catalogue (the product view). */
  | 'not-found'

/** The server answered, but not with results (or did not answer at all). */
export class CatalogueUnavailable extends Error {
  readonly reason: CatalogueUnavailableReason
  constructor(reason: CatalogueUnavailableReason) {
    super(`The catalogue is not available: ${reason}`)
    this.name = 'CatalogueUnavailable'
    this.reason = reason
  }
}

export const REASONS: Record<number, CatalogueUnavailableReason> = {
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
    results: json.results.flatMap((card: unknown) => {
      const parsed = cardSchema.safeParse(card)
      return parsed.success ? [parsed.data] : []
    }),
    nextCursor: typeof json.nextCursor === 'string' ? json.nextCursor : null,
  }
}
