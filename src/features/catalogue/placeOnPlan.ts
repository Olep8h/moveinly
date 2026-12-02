// "Put on a plan" from the page `/catalog`: the product goes to the editor of the chosen project
// through `sessionStorage` (one key, this tab only). The editor takes it once; a product left
// there longer than ten minutes, or meant for another project, is not placed.
import { z } from 'zod'
import { MATERIAL_IDS, PALETTE_IDS } from '#/domain'
import type { ShopId } from '#/server/catalogue/types'
import type { CatalogueCardView } from './remote'

export const HAND_OFF_KEY = 'moveinly:place-product'
const MAX_AGE_MS = 10 * 60_000

/** What the editor needs of a card to put it on a plan (see `productInputOf`). */
export type HandedOffCard = Pick<
  CatalogueCardView,
  | 'id'
  | 'name'
  | 'shop'
  | 'url'
  | 'imageUrl'
  | 'price'
  | 'currency'
  | 'kind'
  | 'width'
  | 'depth'
  | 'height'
  | 'palette'
  | 'materials'
>

const SHOPS = [
  'bonami-cz',
  'bonami-sk',
  'nejlevnejsinabytek-cz',
  'kondela-cz',
  'kondela-sk',
  'tvojregal-sk',
] as const satisfies readonly ShopId[]

const side = z.number().nullable()

const handOffSchema = z.object({
  projectId: z.string(),
  at: z.number(),
  card: z.object({
    id: z.string(),
    name: z.string().min(1),
    shop: z.enum(SHOPS),
    url: z.string(),
    imageUrl: z.string().nullable(),
    price: z.number(),
    currency: z.enum(['CZK', 'EUR']),
    kind: z.string(),
    width: side,
    depth: side,
    height: side,
    // Left by a page from before these fields: the product is placed without them.
    palette: z.enum(PALETTE_IDS).nullable().catch(null),
    materials: z.array(z.enum(MATERIAL_IDS)).max(MATERIAL_IDS.length).catch([]),
  }),
})

function jsonOf(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

interface StorageOptions {
  storage?: Storage
  now?: number
}

/** Leaves a card for the editor of `projectId`; a later one replaces it. */
export function handOffProduct(
  card: HandedOffCard,
  projectId: string,
  { storage = window.sessionStorage, now = Date.now() }: StorageOptions = {},
): void {
  const { id, name, shop, url, imageUrl, price, currency, kind } = card
  const { width, depth, height, palette, materials } = card
  try {
    storage.setItem(
      HAND_OFF_KEY,
      JSON.stringify({
        projectId,
        at: now,
        card: {
          id,
          name,
          shop,
          url,
          imageUrl,
          price,
          currency,
          kind,
          width,
          depth,
          height,
          palette,
          materials,
        },
      }),
    )
  } catch {
    // Storage refused (a private window, full): the project opens without the product.
  }
}

/** The card left for `projectId`, once; null when there is none, it is old, or not for this project. */
export function takeHandedOffProduct(
  projectId: string,
  { storage = window.sessionStorage, now = Date.now() }: StorageOptions = {},
): HandedOffCard | null {
  try {
    const text = storage.getItem(HAND_OFF_KEY)
    if (text === null) return null
    const parsed = handOffSchema.safeParse(jsonOf(text))
    if (parsed.success && parsed.data.projectId !== projectId) return null
    storage.removeItem(HAND_OFF_KEY)
    if (!parsed.success) return null
    const age = now - parsed.data.at
    return age >= 0 && age <= MAX_AGE_MS ? parsed.data.card : null
  } catch {
    return null
  }
}
