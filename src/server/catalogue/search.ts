// Searching the catalogue: by market, kinds, sizes and price, sorted by how well a product suits
// the person's taste (every product has a score for a profile; a gap in a feed gives the
// profile's mean), then by price. With size limits a product comes in a tier: 1 when every limited side is
// known and fits, 2 when some are not known ("check the depth"); one with no limited side known,
// or a known side over a limit, is left out. One result per group of variants. The score is
// worked out in SQL and must equal `tasteMatch` (a test checks it).
// See docs/superpowers/specs/2026-11-27-catalogue-data-design.md.
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  MATERIAL_IDS,
  NEUTRAL_STYLE,
  PALETTE_IDS,
  STYLE_IDS,
  TASTE_WEIGHTS,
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
import type { Side, SizeSource } from './productSizes'
import type { Currency, Market, ShopId } from './types'

const size = z.int().positive().max(100_000)
const money = z.int().nonnegative().max(1_000_000_000)

export const searchQuerySchema = z.strictObject({
  market: z.enum(['cz', 'sk']),
  kinds: z.array(z.string().min(1).max(40)).min(1).max(10),
  maxWidth: size.optional(),
  maxDepth: size.optional(),
  maxHeight: size.optional(),
  minWidth: size.optional(),
  minPrice: money.optional(),
  maxPrice: money.optional(),
  text: z.string().trim().min(1).max(100).optional(),
  limit: z.int().min(1).max(50).default(20),
  cursor: z.string().max(500).optional(),
})
export type SearchQuery = z.output<typeof searchQuerySchema>

export interface SearchResult {
  id: string
  name: string
  shop: ShopId
  market: Market
  url: string
  imageUrl: string | null
  price: number
  currency: Currency
  deliveryDays: number | null
  kind: string
  width: number | null
  depth: number | null
  height: number | null
  sizeSources: Partial<Record<Side, SizeSource>>
  tags: ProductTags
  score: number | null
  /** With size limits: 1 all limited sides known, 2 some unknown. Null without limits. */
  tier: 1 | 2 | null
  unknownSides: Side[]
  variants: Array<{
    id: string
    width: number | null
    depth: number | null
    height: number | null
    price: number
  }>
}

interface Row {
  id: string
  name: string
  shop: ShopId
  market: Market
  url: string
  image_url: string | null
  price: number
  currency: Currency
  delivery_days: number | null
  kind: string
  width: number | null
  depth: number | null
  height: number | null
  size_sources: Partial<Record<Side, SizeSource>>
  style: string | null
  second_style: string | null
  palette: string | null
  tag_materials: string[]
  score: number | null
  tier: number
  variants: SearchResult['variants']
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

/** The sides a query limits, with how. */
function limitsOf(query: SearchQuery): Array<[Side, '<=' | '>=', number]> {
  const limits: Array<[Side, '<=' | '>=', number]> = []
  if (query.maxWidth !== undefined) limits.push(['width', '<=', query.maxWidth])
  if (query.minWidth !== undefined) limits.push(['width', '>=', query.minWidth])
  if (query.maxDepth !== undefined) limits.push(['depth', '<=', query.maxDepth])
  if (query.maxHeight !== undefined)
    limits.push(['height', '<=', query.maxHeight])
  return limits
}

const COLUMN: Record<Side, SQL> = {
  width: sql`width`,
  depth: sql`depth`,
  height: sql`height`,
}

interface Cursor {
  tier: number
  score: number
  price: number
  id: string
}

function readCursor(text: string | undefined): Cursor | null {
  if (text === undefined) return null
  try {
    const value: unknown = JSON.parse(atob(text))
    const parsed = z
      .tuple([z.int(), z.number(), z.int(), z.string().max(200)])
      .safeParse(value)
    if (!parsed.success) return null
    const [tier, score, price, id] = parsed.data
    return { tier, score, price, id }
  } catch {
    return null
  }
}

const writeCursor = (row: Row) =>
  btoa(JSON.stringify([row.tier, row.score ?? -1, row.price, row.id]))

const oneOf = <T extends string>(ids: readonly T[], value: string | null) =>
  value !== null && (ids as readonly string[]).includes(value)
    ? (value as T)
    : null

export async function searchProducts(
  db: ProjectsDb,
  query: SearchQuery,
  profile: TasteProfile | null,
): Promise<{ results: SearchResult[]; nextCursor: string | null }> {
  const limits = limitsOf(query)
  const sides = [...new Set(limits.map(([side]) => side))]
  const where: SQL[] = [
    sql`market = ${query.market}`,
    sql`kind in (${sql.join(
      query.kinds.map((kind) => sql`${kind}`),
      sql`, `,
    )})`,
    sql`available`,
    sql`removed_at is null`,
    ...limits.map(
      ([side, op, value]) =>
        sql`(${COLUMN[side]} is null or ${COLUMN[side]} ${sql.raw(op)} ${value})`,
    ),
  ]
  if (query.minPrice !== undefined) where.push(sql`price >= ${query.minPrice}`)
  if (query.maxPrice !== undefined) where.push(sql`price <= ${query.maxPrice}`)
  if (query.text !== undefined) {
    const pattern = `%${query.text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`
    where.push(sql`name ilike ${pattern}`)
  }
  const tier =
    sides.length === 0
      ? sql`0`
      : sql`(case when ${sql.join(
          sides.map((side) => sql`${COLUMN[side]} is not null`),
          sql` and `,
        )} then 1 when ${sql.join(
          sides.map((side) => sql`${COLUMN[side]} is not null`),
          sql` or `,
        )} then 2 else null end)`
  const cursor = readCursor(query.cursor)
  const after = cursor
    ? sql`and (tier, -coalesce(score, -1::float8), price, id) > (${cursor.tier}::int, ${-cursor.score}::float8, ${cursor.price}::int, ${cursor.id})`
    : sql``

  const result: unknown = await db.execute(sql`
    with filtered as (
      select *, ${scoreOf(profile)} as score, ${tier} as tier,
        coalesce('g:' || group_id, 'p:' || id) as grp
      from catalogue_products
      where ${sql.join(where, sql` and `)}
    ),
    ranked as (
      select *,
        row_number() over (
          partition by grp
          order by tier, coalesce(score, -1::float8) desc, price, id
        ) as rank,
        json_agg(json_build_object(
          'id', id, 'width', width, 'depth', depth, 'height', height, 'price', price
        )) over (partition by grp) as variants
      from filtered
      where tier is not null
    )
    select * from ranked
    where rank = 1 ${after}
    order by tier, coalesce(score, -1::float8) desc, price, id
    limit ${query.limit + 1}
  `)
  const rows = (result as { rows: Row[] }).rows
  const page = rows.slice(0, query.limit)
  const last = page.at(-1)
  return {
    results: page.map((row) => ({
      id: row.id,
      name: row.name,
      shop: row.shop,
      market: row.market,
      url: row.url,
      imageUrl: row.image_url,
      price: row.price,
      currency: row.currency,
      deliveryDays: row.delivery_days,
      kind: row.kind,
      width: row.width,
      depth: row.depth,
      height: row.height,
      sizeSources: row.size_sources,
      tags: {
        style: oneOf<StyleId>(STYLE_IDS, row.style),
        secondStyle: oneOf<StyleId>(STYLE_IDS, row.second_style),
        palette: oneOf<PaletteId>(PALETTE_IDS, row.palette),
        materials: row.tag_materials.flatMap((material) => {
          const known = oneOf<MaterialId>(MATERIAL_IDS, material)
          return known ? [known] : []
        }),
      },
      score: row.score,
      tier: row.tier === 1 || row.tier === 2 ? row.tier : null,
      unknownSides: sides.filter((side) => row[side] === null),
      variants: row.variants,
    })),
    nextCursor: rows.length > query.limit && last ? writeCursor(last) : null,
  }
}
