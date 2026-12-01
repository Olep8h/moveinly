// The catalogue in Postgres: products written by the nightly import, the queue of product pages
// to read sizes from, and the log of import runs. Plain functions over a Drizzle database, tested
// on PGlite. See docs/superpowers/specs/2026-11-27-catalogue-data-design.md.
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
} from 'drizzle-orm'
import {
  catalogueImports,
  cataloguePageSizes,
  catalogueProducts,
} from '#/db/schema'
import type { ProjectsDb } from '#/server/projects/store'
import type { ShopId } from './types'

const DAY = 24 * 60 * 60 * 1000
/** A size read from a page is read again after this long. */
const RECHECK_AFTER = 30 * DAY
/** A page that failed this many times (a first try and three more) is not tried again. */
const MAX_ATTEMPTS = 4
/** Kinds whose depth decides whether they fit: their pages are read first. */
const DEPTH_FIRST = [
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_small',
  'sofa_u',
  'wardrobe',
  'hall_wardrobe',
  'bookshelf',
  'shelf',
  'dresser',
  'sideboard',
]

type ProductInsert = typeof catalogueProducts.$inferInsert

/**
 * One product as the import writes it: everything but the times and the style (its label comes
 * from the style scores, B6). Palette and materials come from the feed's words, by rules.
 */
export type CatalogueRow = Omit<
  ProductInsert,
  | 'firstSeenAt'
  | 'lastSeenAt'
  | 'updatedAt'
  | 'removedAt'
  | 'style'
  | 'secondStyle'
  | 'palette'
  | 'tagMaterials'
  | 'tagSource'
> & {
  shop: ShopId
  palette: string | null
  tagMaterials: string[]
  tagSource: 'rules' | null
}

export interface ImportCounts {
  seen: number
  /** Entries that could not be read as a product (no id, name, address or price). */
  unreadable: number
  created: number
  changed: number
  unmapped: number
  withoutSize: number
}

export interface PageSizes {
  width?: number
  depth?: number
  height?: number
  /** A side on the floor of a bed or a table, in no fixed direction. */
  length?: number
}

/** The columns whose change makes a product "changed". */
const DATA_COLUMNS = [
  'name',
  'url',
  'image_url',
  'price',
  'old_price',
  'currency',
  'available',
  'delivery_days',
  'kind',
  'shop_category',
  'group_id',
  'width',
  'depth',
  'height',
  'size_sources',
  'colour',
  'materials',
  'palette',
  'tag_materials',
  'tag_source',
  'images',
  'description',
  'params',
  'seats',
  'seats_source',
  'mattress_width',
] as const
const ours = sql.raw(
  DATA_COLUMNS.map((name) => `"catalogue_products"."${name}"`).join(', '),
)
const theirs = sql.raw(
  DATA_COLUMNS.map((name) => `excluded."${name}"`).join(', '),
)

/**
 * Writes products seen in an import run: new ones are added, known ones updated and marked as
 * seen (and no longer removed). `updated_at` moves only when the data changed. One id twice in
 * a batch keeps the last.
 */
export async function upsertProducts(
  db: ProjectsDb,
  rows: CatalogueRow[],
  seenAt: Date,
): Promise<{ created: number; changed: number }> {
  const unique = [...new Map(rows.map((row) => [row.id, row])).values()]
  if (unique.length === 0) return { created: 0, changed: 0 }
  const isChange = sql`(${ours}) is distinct from (${theirs})`
  const written = await db
    .insert(catalogueProducts)
    .values(
      unique.map((row) => ({
        ...row,
        firstSeenAt: seenAt,
        lastSeenAt: seenAt,
        updatedAt: seenAt,
      })),
    )
    .onConflictDoUpdate({
      target: catalogueProducts.id,
      set: {
        ...Object.fromEntries(
          DATA_COLUMNS.map((name) => [
            camel(name),
            sql.raw(`excluded."${name}"`),
          ]),
        ),
        // The picture key follows `image_url`, which is compared: written, never counted as a change,
        // so rows from before the column (migration 0006) get theirs quietly.
        pictureKey: sql.raw('excluded."picture_key"'),
        lastSeenAt: seenAt,
        removedAt: null,
        updatedAt: sql`case when ${isChange} then ${seenAt} else ${catalogueProducts.updatedAt} end`,
      },
    })
    .returning({
      firstSeenAt: catalogueProducts.firstSeenAt,
      updatedAt: catalogueProducts.updatedAt,
    })
  let created = 0
  let changed = 0
  for (const row of written) {
    if (row.firstSeenAt.getTime() === seenAt.getTime()) created++
    else if (row.updatedAt.getTime() === seenAt.getTime()) changed++
  }
  return { created, changed }
}

function camel(name: string): string {
  return name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())
}

/**
 * Puts products in the queue of pages to read, to be read from `now`; one already there is left
 * as it is. The time comes from the caller, as everywhere in the import, not from the database.
 */
export async function queuePageSizes(
  db: ProjectsDb,
  ids: string[],
  now: Date,
): Promise<void> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return
  await db
    .insert(cataloguePageSizes)
    .values(
      unique.map((productId) => ({
        productId,
        status: 'pending',
        nextAttemptAt: now,
      })),
    )
    .onConflictDoNothing()
}

/** Sizes found on the pages of these products. */
export async function pageSizesOf(
  db: ProjectsDb,
  ids: string[],
): Promise<Map<string, PageSizes>> {
  if (ids.length === 0) return new Map()
  const rows = await db
    .select()
    .from(cataloguePageSizes)
    .where(
      and(
        inArray(cataloguePageSizes.productId, ids),
        eq(cataloguePageSizes.status, 'found'),
      ),
    )
  return new Map(
    rows.map((row) => {
      const sizes: PageSizes = {}
      if (row.width !== null) sizes.width = row.width
      if (row.depth !== null) sizes.depth = row.depth
      if (row.height !== null) sizes.height = row.height
      if (row.length !== null) sizes.length = row.length
      return [row.productId, sizes]
    }),
  )
}

/**
 * Ends an import run of a shop: logs it and, when the feed was read whole and the run saw at
 * least half of the shop's products, marks the ones it did not see as removed.
 * `acceptShrink` (the owner's one-off `CATALOGUE_ACCEPT_SHRINK`, for a shop that really shrank)
 * removes what was not seen even when the run saw under half; the run is then not suspicious.
 */
export async function finishRun(
  db: ProjectsDb,
  run: {
    shop: ShopId
    startedAt: Date
    finishedAt: Date
    complete: boolean
    counts: ImportCounts
    error?: string
    acceptShrink?: boolean
  },
): Promise<{ removed: number; suspicious: boolean }> {
  const [{ before }] = await db
    .select({ before: sql<number>`count(*)::int` })
    .from(catalogueProducts)
    .where(
      and(
        eq(catalogueProducts.shop, run.shop),
        isNull(catalogueProducts.removedAt),
        lt(catalogueProducts.firstSeenAt, run.startedAt),
      ),
    )
  const suspicious =
    run.complete && !run.acceptShrink && run.counts.seen * 2 < before
  let removed = 0
  if (run.complete && !suspicious) {
    const gone = await db
      .update(catalogueProducts)
      .set({ removedAt: run.finishedAt })
      .where(
        and(
          eq(catalogueProducts.shop, run.shop),
          isNull(catalogueProducts.removedAt),
          lt(catalogueProducts.lastSeenAt, run.startedAt),
        ),
      )
      .returning({ id: catalogueProducts.id })
    removed = gone.length
  }
  await db.insert(catalogueImports).values({
    shop: run.shop,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    complete: run.complete,
    ...run.counts,
    removed,
    suspicious,
    error: run.error ?? null,
  })
  return { removed, suspicious }
}

/**
 * Pages to read now: new ones, failed ones not tried too often, and sizes found over 30 days
 * ago. Products that can be ordered first, then the kinds where depth decides.
 */
export async function takePending(
  db: ProjectsDb,
  limit: number,
  now: Date,
): Promise<Array<{ productId: string; url: string }>> {
  const stale = new Date(now.getTime() - RECHECK_AFTER)
  return db
    .select({
      productId: cataloguePageSizes.productId,
      url: catalogueProducts.url,
    })
    .from(cataloguePageSizes)
    .innerJoin(
      catalogueProducts,
      eq(catalogueProducts.id, cataloguePageSizes.productId),
    )
    .where(
      and(
        isNull(catalogueProducts.removedAt),
        lte(cataloguePageSizes.nextAttemptAt, now),
        or(
          eq(cataloguePageSizes.status, 'pending'),
          and(
            eq(cataloguePageSizes.status, 'failed'),
            lt(cataloguePageSizes.attempts, MAX_ATTEMPTS),
          ),
          // A size found, or a page that stated none, is looked at again after 30 days.
          and(
            inArray(cataloguePageSizes.status, ['found', 'none']),
            lt(cataloguePageSizes.fetchedAt, stale),
          ),
        ),
      ),
    )
    .orderBy(
      desc(catalogueProducts.available),
      sql`case when ${inArray(catalogueProducts.kind, DEPTH_FIRST)} then 0 else 1 end`,
      asc(cataloguePageSizes.productId),
    )
    .limit(limit)
}

/**
 * What reading a product's page gave. A failed read is tried again a day later, then two days.
 * A size found before is kept when checking it again fails or finds nothing: a page that is down
 * or was redone does not take away what it once said.
 */
export async function recordPage(
  db: ProjectsDb,
  productId: string,
  result: {
    status: 'found' | 'none' | 'failed'
    sizes?: PageSizes
    now: Date
  },
): Promise<void> {
  const { status, now } = result
  const where = eq(cataloguePageSizes.productId, productId)
  const current = (
    await db
      .select({
        status: cataloguePageSizes.status,
        attempts: cataloguePageSizes.attempts,
      })
      .from(cataloguePageSizes)
      .where(where)
  ).at(0)
  const wasFound = current?.status === 'found'
  if (status === 'failed') {
    const attempts = (current?.attempts ?? 0) + 1
    if (wasFound && attempts >= MAX_ATTEMPTS) {
      // Checking again keeps failing: keep the size, and look again in 30 days.
      await db
        .update(cataloguePageSizes)
        .set({ attempts: 0, fetchedAt: now, nextAttemptAt: now })
        .where(where)
      return
    }
    await db
      .update(cataloguePageSizes)
      .set({
        ...(wasFound ? {} : { status }),
        attempts,
        nextAttemptAt: new Date(now.getTime() + attempts * DAY),
      })
      .where(where)
    return
  }
  if (status === 'none' && wasFound) {
    await db
      .update(cataloguePageSizes)
      .set({ attempts: 0, fetchedAt: now, nextAttemptAt: now })
      .where(where)
    return
  }
  await db
    .update(cataloguePageSizes)
    .set({
      status,
      width: result.sizes?.width ?? null,
      depth: result.sizes?.depth ?? null,
      height: result.sizes?.height ?? null,
      length: result.sizes?.length ?? null,
      attempts: 0,
      fetchedAt: now,
      nextAttemptAt: now,
    })
    .where(where)
}

/** The whole database's size in MB, one decimal: the nightly import reports it (owner, 2026-11-30). */
export async function databaseSizeMb(db: ProjectsDb): Promise<number> {
  const result = await db.execute<{ bytes: string | number }>(
    sql`select pg_database_size(current_database()) as bytes`,
  )
  const rows = Array.isArray(result)
    ? result
    : (result as { rows: Array<{ bytes: string | number }> }).rows
  const bytes = Number(rows[0]?.bytes ?? 0)
  return Math.round((bytes / 1024 / 1024) * 10) / 10
}
