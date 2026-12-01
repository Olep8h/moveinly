// Searching the catalogue: by market, kinds, the place's limits, price, colour, material and
// stock, sorted by taste, price, fit or discount, a page at a time (a keyset cursor per sort).
// With a place a product comes in a tier: 1 when every limited side is known and fits, 2 when
// some are not known ("check the depth"); one with no limited side known is left out, and one
// with a known side over a limit is only in the "does not fit" list (`outside`). One result per
// group of variants: the variant first by the active sort. The taste score is worked out in SQL
// and must equal `tasteMatch` (a test checks it).
// See docs/superpowers/specs/2026-11-27-catalogue-data-design.md and 2026-11-30-catalogue-ui-design.md.
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  MATERIAL_IDS,
  MATTRESS_WIDTHS,
  NEUTRAL_STYLE,
  PALETTE_IDS,
  STYLE_IDS,
  TASTE_WEIGHTS,
  WIDTH_BANDS,
  WIDTH_BAND_IDS,
  materialsMean,
  paletteMean,
} from '#/domain'
import type { SQL } from 'drizzle-orm'
import type {
  MaterialId,
  PaletteId,
  ProductTags,
  StyleId,
  TasteProfile,
} from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'
import { SHOPS, hidesOldPrice } from './shops'
import type { Side } from './productSizes'
import type { Currency, Market, ShopId } from './types'

const size = z.int().positive().max(100_000)
const money = z.int().nonnegative().max(1_000_000_000)

export const SORTS = [
  'taste',
  'price-asc',
  'price-desc',
  'fit',
  'discount',
] as const
export type SearchSort = (typeof SORTS)[number]

export const searchQuerySchema = z
  .strictObject({
    /** Missing: the API fills in the account's market or the visitor's country. */
    market: z.enum(['cz', 'sk']).optional(),
    kinds: z.array(z.string().min(1).max(40)).min(1).max(10),
    sort: z.enum(SORTS).default('price-asc'),
    /** The place's limits (from the plan's free space), in mm. */
    place: z
      .strictObject({
        maxWidth: size.optional(),
        maxDepth: size.optional(),
        maxHeight: size.optional(),
      })
      .optional(),
    /** The products that break a limit of the place (the "does not fit" list). */
    outside: z.boolean().default(false),
    minPrice: money.optional(),
    maxPrice: money.optional(),
    palettes: z.array(z.enum(PALETTE_IDS)).max(PALETTE_IDS.length).default([]),
    materials: z
      .array(z.enum(MATERIAL_IDS))
      .max(MATERIAL_IDS.length)
      .default([]),
    inStock: z.boolean().default(true),
    /** The kind's own filters (review 2026-11-30, 1.3): a product without the value does not pass. */
    minSeats: z.int().min(1).max(20).optional(),
    mattressWidth: z.literal(MATTRESS_WIDTHS).optional(),
    widthBand: z.enum(WIDTH_BAND_IDS).optional(),
    text: z.string().trim().min(1).max(100).optional(),
    limit: z.int().min(1).max(48).default(24),
    cursor: z.string().max(500).optional(),
  })
  .refine((query) => !query.outside || query.place !== undefined, {
    message: 'outside needs a place',
    path: ['outside'],
  })
export type SearchQuery = z.output<typeof searchQuerySchema>

/** A query the server can answer, but not as asked. */
export class SearchRefused extends Error {
  readonly reason: 'taste-without-profile' | 'bad-cursor'
  constructor(reason: 'taste-without-profile' | 'bad-cursor') {
    super(`The search was refused: ${reason}`)
    this.name = 'SearchRefused'
    this.reason = reason
  }
}

/** What a catalogue card shows. */
export interface CatalogueCard {
  id: string
  name: string
  shop: ShopId
  url: string
  imageUrl: string | null
  price: number
  /** The shop's price before a sale, when it holds and the shop's is shown; null otherwise. */
  oldPrice: number | null
  currency: Currency
  available: boolean
  kind: string
  width: number | null
  depth: number | null
  height: number | null
  unknownSides: Side[]
  /** With a place: 1 all limited sides known, 2 some unknown. Null without a place and in the "does not fit" list. */
  tier: 1 | 2 | null
  variantCount: number
  /** How many sit at the table or on the sofa; `seatsSource` says whether the shop said so or it was worked out. */
  seats: number | null
  seatsSource: 'feed' | 'size' | null
  /** A bed's mattress width, mm. */
  mattressWidth: number | null
  /** What the product looks like (the B6 tags), kept on the plan's product for the 3D view. */
  palette: PaletteId | null
  materials: MaterialId[]
}

/** A search result: the card, plus what the server sorted by (not sent to the browser). */
export interface SearchResult extends CatalogueCard {
  tags: ProductTags
  score: number | null
}

interface Row {
  id: string
  name: string
  shop: ShopId
  url: string
  image_url: string | null
  price: number
  old_price: number | null
  currency: Currency
  available: boolean
  kind: string
  width: number | null
  depth: number | null
  height: number | null
  seats: number | null
  seats_source: string | null
  mattress_width: number | null
  style: string | null
  second_style: string | null
  palette: string | null
  tag_materials: string[]
  score: number | null
  k0: number
  k1: number
  k2: number
  k3: number
  variant_count: number
}

/** `case <column> when 'id' then <value> … else <otherwise> end`, from a profile's numbers. */
function caseOf<T extends string>(
  column: SQL,
  ids: readonly T[],
  value: (id: T) => number,
  otherwise: SQL,
): SQL {
  const whens = ids.map((id) => sql`when ${id} then ${value(id)}::float8`)
  return sql`(case ${column} ${sql.join(whens, sql` `)} else ${otherwise} end)`
}

/** `tasteMatch` in SQL, for each row; it must give the same number (a test checks it). */
function scoreOf(profile: TasteProfile | null): SQL {
  if (!profile) return sql`null::float8`
  const palette = caseOf(
    sql`palette`,
    PALETTE_IDS,
    (id) => profile.palettes[id],
    sql`${paletteMean(profile)}::float8`,
  )
  const known = MATERIAL_IDS.filter((id) => profile.materials[id] !== undefined)
  const material =
    known.length === 0
      ? sql`null::float8`
      : caseOf(
          sql`m`,
          known,
          (id) => profile.materials[id] ?? 0,
          sql`null::float8`,
        )
  const materials = sql`coalesce((select max(${material}) from unnest(tag_materials) as m), ${materialsMean(profile)}::float8)`
  const total = sql`${TASTE_WEIGHTS.style}::float8 * ${NEUTRAL_STYLE}::float8
    + ${TASTE_WEIGHTS.palette}::float8 * ${palette}
    + ${TASTE_WEIGHTS.materials}::float8 * ${materials}`
  return sql`round((${total})::numeric, 6)::float8`
}

type Limit = [Side, number]

/** The sides the place limits, with their limits. */
function limitsOf(query: SearchQuery): Limit[] {
  const place = query.place ?? {}
  const limits: Limit[] = []
  if (place.maxWidth !== undefined) limits.push(['width', place.maxWidth])
  if (place.maxDepth !== undefined) limits.push(['depth', place.maxDepth])
  if (place.maxHeight !== undefined) limits.push(['height', place.maxHeight])
  return limits
}

const COLUMN: Record<Side, SQL> = {
  width: sql`width`,
  depth: sql`depth`,
  height: sql`height`,
}

/** The cursor: the sort, a hash of the filters, the tier and three sort keys of the last row, and its id. */
const cursorSchema = z.tuple([
  z.enum(SORTS),
  z.string().max(20),
  // The tier (0-2), three finite keys and an id without a NUL: anything else is not a cursor of ours,
  // and must be refused here rather than fail in the database.
  z.int().min(0).max(2),
  z.number().min(-1e15).max(1e15),
  z.number().min(-1e15).max(1e15),
  z.number().min(-1e15).max(1e15),
  z
    .string()
    .max(200)
    .refine((id) => !id.includes(String.fromCharCode(0))),
])
type Cursor = z.output<typeof cursorSchema>

/**
 * A short hash of what the query asks for (everything but the cursor and the page size), so a
 * cursor is refused with other filters instead of giving a wrong page (owner, 2026-11-30).
 */
export function filtersKey(query: SearchQuery & { market: Market }): string {
  const sorted = (list: readonly string[]) => [...list].sort()
  const text = JSON.stringify([
    query.market,
    query.sort,
    sorted(query.kinds),
    query.place?.maxWidth ?? null,
    query.place?.maxDepth ?? null,
    query.place?.maxHeight ?? null,
    query.outside,
    query.minPrice ?? null,
    query.maxPrice ?? null,
    sorted(query.palettes),
    sorted(query.materials),
    query.inStock,
    query.text ?? null,
    query.minSeats ?? null,
    query.mattressWidth ?? null,
    query.widthBand ?? null,
  ])
  // FNV-1a, 32 bits: a check against mistakes, not a secret.
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

function readCursor(
  text: string | undefined,
  sort: SearchSort,
  key: string,
): Cursor | null {
  if (text === undefined) return null
  let parsed: ReturnType<typeof cursorSchema.safeParse>
  try {
    parsed = cursorSchema.safeParse(JSON.parse(atob(text)))
  } catch {
    throw new SearchRefused('bad-cursor')
  }
  if (!parsed.success || parsed.data[0] !== sort || parsed.data[1] !== key)
    throw new SearchRefused('bad-cursor')
  return parsed.data
}

const writeCursor = (sort: SearchSort, key: string, row: Row) =>
  btoa(JSON.stringify([sort, key, row.k0, row.k1, row.k2, row.k3, row.id]))

const oneOf = <T extends string>(ids: readonly T[], value: string | null) =>
  value !== null && (ids as readonly string[]).includes(value)
    ? (value as T)
    : null

/** A product's stored tags as the taste code knows them; anything else is dropped. */
export function productTagsOf(stored: {
  style: string | null
  secondStyle: string | null
  palette: string | null
  materials: readonly string[]
}): ProductTags {
  return {
    style: oneOf<StyleId>(STYLE_IDS, stored.style),
    secondStyle: oneOf<StyleId>(STYLE_IDS, stored.secondStyle),
    palette: oneOf<PaletteId>(PALETTE_IDS, stored.palette),
    materials: stored.materials.flatMap((material) => {
      const known = oneOf<MaterialId>(MATERIAL_IDS, material)
      return known ? [known] : []
    }),
  }
}

/** The shops whose price before a sale is not shown (`oldPrice: 'hide'` in `shops.ts`). */
const HIDING_OLD_PRICE: readonly ShopId[] = SHOPS.map((shop) => shop.id).filter(
  hidesOldPrice,
)

/**
 * One page of products for the query, sorted by `query.sort` (each sort's keys are k1-k3, all
 * ascending, then id), one per group of variants: the variant first by the same order.
 * Throws `SearchRefused` for a taste sort without a profile or a cursor of another sort.
 */
export async function searchProducts(
  db: ProjectsDb,
  query: SearchQuery & { market: Market },
  profile: TasteProfile | null,
  options: { hideOldPrice?: readonly ShopId[] } = {},
): Promise<{ results: SearchResult[]; nextCursor: string | null }> {
  if (query.sort === 'taste' && profile === null)
    throw new SearchRefused('taste-without-profile')
  const key = filtersKey(query)
  const cursor = readCursor(query.cursor, query.sort, key)
  const hidden = options.hideOldPrice ?? HIDING_OLD_PRICE
  const limits = limitsOf(query)
  const sides = limits.map(([side]) => side)
  const where: SQL[] = [
    sql`market = ${query.market}`,
    sql`kind in (${sql.join(
      query.kinds.map((kind) => sql`${kind}`),
      sql`, `,
    )})`,
    sql`removed_at is null`,
  ]
  if (query.inStock) where.push(sql`available`)
  if (query.minPrice !== undefined) where.push(sql`price >= ${query.minPrice}`)
  if (query.maxPrice !== undefined) where.push(sql`price <= ${query.maxPrice}`)
  if (query.text !== undefined) {
    const pattern = `%${query.text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
    where.push(sql`name ilike ${pattern}`)
  }
  if (query.minSeats !== undefined) where.push(sql`seats >= ${query.minSeats}`)
  if (query.mattressWidth !== undefined)
    where.push(sql`mattress_width = ${query.mattressWidth}`)
  if (query.widthBand !== undefined) {
    const { above, upTo } = WIDTH_BANDS[query.widthBand]
    if (above !== null) where.push(sql`width > ${above}`)
    if (upTo !== null) where.push(sql`width <= ${upTo}`)
  }
  if (query.palettes.length > 0)
    where.push(
      sql`palette in (${sql.join(
        query.palettes.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    )
  if (query.materials.length > 0)
    where.push(
      sql`tag_materials && array[${sql.join(
        query.materials.map((id) => sql`${id}`),
        sql`, `,
      )}]::text[]`,
    )
  const over = limits.map(
    ([side, value]) => sql`coalesce(${COLUMN[side]} > ${value}, false)`,
  )
  if (query.outside) where.push(sql`(${sql.join(over, sql` or `)})`)
  else
    for (const [side, value] of limits)
      where.push(sql`(${COLUMN[side]} is null or ${COLUMN[side]} <= ${value})`)

  const known = (join: SQL) =>
    sql.join(
      sides.map((side) => sql`${COLUMN[side]} is not null`),
      join,
    )
  // Tier: 0 without a place and in the "does not fit" list; else 1 all limited sides known, 2 some.
  const tier =
    sides.length === 0 || query.outside
      ? sql`0`
      : sql`(case when ${known(sql` and `)} then 1 when ${known(sql` or `)} then 2 else null end)`
  const oldPrice =
    hidden.length === 0
      ? sql`old_price`
      : sql`(case when shop in (${sql.join(
          hidden.map((shop) => sql`${shop}`),
          sql`, `,
        )}) then null else old_price end)`
  const discount = sql`(case when ${oldPrice} > price then (${oldPrice} - price)::float8 / ${oldPrice} end)`
  // Best fit: the room left to the limits (a side without a limit or a size counts 0); in the
  // "does not fit" list, how far over them.
  const room = query.outside
    ? limits.map(
        ([side, value]) =>
          sql`greatest(coalesce(${COLUMN[side]} - ${value}, 0), 0)`,
      )
    : limits.map(
        ([side, value]) => sql`coalesce(${value} - ${COLUMN[side]}, 0)`,
      )
  const fit = room.length === 0 ? sql`0` : sql.join(room, sql` + `)
  const KEYS: Record<SearchSort, [SQL, SQL, SQL]> = {
    taste: [sql`-coalesce(score, -1)`, sql`price`, sql`0`],
    'price-asc': [sql`price`, sql`0`, sql`0`],
    'price-desc': [sql`-price`, sql`0`, sql`0`],
    fit: [sql`${fit}`, sql`price`, sql`0`],
    discount: [sql`coalesce(-${discount}, 1)`, sql`price`, sql`0`],
  }
  const [k1, k2, k3] = KEYS[query.sort]
  const after = cursor
    ? sql`and (tier, k1, k2, k3, id) > (${cursor[2]}::int, ${cursor[3]}::float8, ${cursor[4]}::float8, ${cursor[5]}::float8, ${cursor[6]})`
    : sql``

  const result: unknown = await db.execute(sql`
    with filtered as (
      select *, ${scoreOf(profile)} as score, ${tier} as tier,
        coalesce('g:' || group_id, 'p:' || id) as grp
      from catalogue_products
      where ${sql.join(where, sql` and `)}
    ),
    keyed as (
      select *, ${oldPrice} as shown_old_price,
        (${k1})::float8 as k1, (${k2})::float8 as k2, (${k3})::float8 as k3
      from filtered
      where tier is not null
    ),
    ranked as (
      select *,
        row_number() over (
          partition by grp order by tier, k1, k2, k3, id
        ) as rank,
        count(*) over (partition by grp) as variant_count
      from keyed
    )
    select id, name, shop, url, image_url, price,
      case when shown_old_price > price then shown_old_price end as old_price,
      currency, available, kind, width, depth, height,
      seats, seats_source, mattress_width, style, second_style,
      palette, tag_materials, score, tier as k0, k1, k2, k3,
      variant_count::int as variant_count
    from ranked
    where rank = 1 ${after}
    order by tier, k1, k2, k3, id
    limit ${query.limit + 1}
  `)
  const rows = (result as { rows: Row[] }).rows
  const page = rows.slice(0, query.limit)
  const last = page.at(-1)
  return {
    results: page.map((row) => {
      const tags = productTagsOf({
        style: row.style,
        secondStyle: row.second_style,
        palette: row.palette,
        materials: row.tag_materials,
      })
      return {
        id: row.id,
        name: row.name,
        shop: row.shop,
        url: row.url,
        imageUrl: row.image_url,
        price: row.price,
        oldPrice: row.old_price,
        currency: row.currency,
        available: row.available,
        kind: row.kind,
        width: row.width,
        depth: row.depth,
        height: row.height,
        unknownSides: sides.filter((side) => row[side] === null),
        tier: row.k0 === 1 || row.k0 === 2 ? row.k0 : null,
        variantCount: row.variant_count,
        seats: row.seats,
        seatsSource:
          row.seats_source === 'feed' || row.seats_source === 'size'
            ? row.seats_source
            : null,
        mattressWidth: row.mattress_width,
        palette: tags.palette,
        materials: tags.materials,
        tags,
        score: row.score,
      }
    }),
    nextCursor:
      rows.length > query.limit && last
        ? writeCursor(query.sort, key, last)
        : null,
  }
}
