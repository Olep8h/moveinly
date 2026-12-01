// The style scores' store (B6, step 3): the (picture, kind) pairs still to score for a model
// version, what scoring one gave, and the per-style statistics worked out from the scored ones.
// Plain functions over a Drizzle database, tested on PGlite.
// See docs/superpowers/specs/2026-11-29-style-scores-design.md.
import { and, eq, sql } from 'drizzle-orm'
import { STYLE_IDS } from '#/domain'
import { catalogueStyleScores, catalogueStyleStats } from '#/db/schema'
import { productVector, styleStats } from './style/styleMath'
import type { ProjectsDb } from '#/server/projects/store'

/** A failed picture is not taken again after this many attempts (a first try and three more). */
export const MAX_STYLE_ATTEMPTS = 4

export interface StylePending {
  pictureKey: string
  kind: string
  /** One of the pair's products' picture addresses, and that product's name. */
  imageUrl: string
  name: string
}

export interface StyleStatsRow {
  model: string
  mean: number[]
  sd: number[]
  k: number
  pictures: number
}

const rowsOf = <T>(result: unknown): T[] =>
  Array.isArray(result) ? (result as T[]) : (result as { rows: T[] }).rows

/**
 * Pairs to score now: (picture, kind) of products that can be ordered and are not removed, with
 * no row for the model, or a failed row that is due and not tried too often. In a random order
 * fixed by `seed`, so the first nights score a random part of the catalogue.
 */
export async function takeStylePending(
  db: ProjectsDb,
  model: string,
  limit: number,
  now: Date,
  seed: number,
): Promise<StylePending[]> {
  const result = await db.execute(sql`
    with pairs as (
      select distinct on (picture_key, kind) picture_key, kind, image_url, name
      from catalogue_products
      where available and removed_at is null
        and picture_key is not null and image_url is not null
      order by picture_key, kind, id
    )
    select pairs.picture_key, pairs.kind, pairs.image_url, pairs.name
    from pairs
    left join catalogue_style_scores scores
      on scores.picture_key = pairs.picture_key
      and scores.kind = pairs.kind
      and scores.model = ${model}
    where scores.picture_key is null
      or (scores.status = 'failed'
        and scores.attempts < ${MAX_STYLE_ATTEMPTS}
        and scores.next_attempt_at <= ${now.toISOString()}::timestamptz)
    order by md5(pairs.picture_key || '|' || pairs.kind || '|' || ${String(seed)}),
      pairs.picture_key, pairs.kind
    limit ${limit}
  `)
  return rowsOf<{
    picture_key: string
    kind: string
    image_url: string
    name: string
  }>(result).map((row) => ({
    pictureKey: row.picture_key,
    kind: row.kind,
    imageUrl: row.image_url,
    name: row.name,
  }))
}

export interface StyleRecord {
  pictureKey: string
  kind: string
  model: string
  status: 'scored' | 'skipped' | 'failed'
  raw?: number[]
  now: Date
}

const DAY = 24 * 60 * 60 * 1000

/** A usable raw row: 8 finite numbers (NaN or an infinity would poison the statistics and the sum in SQL). */
export function isUsableRaw(
  raw: readonly unknown[] | null | undefined,
): raw is number[] {
  return (
    raw != null &&
    raw.length === STYLE_IDS.length &&
    raw.every((value) => typeof value === 'number' && Number.isFinite(value))
  )
}

const KEY = [
  catalogueStyleScores.pictureKey,
  catalogueStyleScores.kind,
  catalogueStyleScores.model,
]

/**
 * What scoring pairs gave, written at once (one batch of the nightly job is one or two
 * statements). `scored` (with its 8 raw numbers) and `skipped` are final for the model; `failed`
 * counts an attempt and is due again after 1, 2, then 4 days. Each pair at most once. A `scored`
 * result whose numbers are not 8 finite ones (`isUsableRaw`) is recorded `failed`.
 */
export async function recordStyles(
  db: ProjectsDb,
  entries: StyleRecord[],
): Promise<void> {
  const unique = [
    ...new Map(
      entries.map((entry) => [
        `${entry.pictureKey}|${entry.kind}|${entry.model}`,
        entry.status === 'scored' && !isUsableRaw(entry.raw)
          ? { ...entry, status: 'failed' as const, raw: undefined }
          : entry,
      ]),
    ).values(),
  ]
  const key = (entry: StyleRecord) => ({
    pictureKey: entry.pictureKey,
    kind: entry.kind,
    model: entry.model,
  })
  const failed = unique.filter((entry) => entry.status === 'failed')
  const final = unique.filter((entry) => entry.status !== 'failed')
  if (failed.length > 0)
    await db
      .insert(catalogueStyleScores)
      .values(
        failed.map((entry) => ({
          ...key(entry),
          status: 'failed',
          attempts: 1,
          nextAttemptAt: new Date(entry.now.getTime() + DAY),
        })),
      )
      .onConflictDoUpdate({
        target: KEY,
        set: {
          status: 'failed',
          raw: null,
          attempts: sql`${catalogueStyleScores.attempts} + 1`,
          // The new row says now + 1 day; after the 2nd and 3rd failures the wait is 2 and 4
          // days (2^attempts before this one). The 4th is the last.
          nextAttemptAt: sql`excluded.next_attempt_at + (power(2, ${catalogueStyleScores.attempts}) - 1) * interval '1 day'`,
        },
      })
  if (final.length > 0)
    await db
      .insert(catalogueStyleScores)
      .values(
        final.map((entry) => ({
          ...key(entry),
          status: entry.status,
          raw: entry.status === 'scored' ? (entry.raw ?? null) : null,
          scoredAt: entry.now,
          nextAttemptAt: null,
        })),
      )
      .onConflictDoUpdate({
        target: KEY,
        set: {
          status: sql`excluded.status`,
          raw: sql`excluded.raw`,
          scoredAt: sql`excluded.scored_at`,
          nextAttemptAt: null,
        },
      })
}

/** One pair's result (`recordStyles` of one). */
export function recordStyle(db: ProjectsDb, entry: StyleRecord): Promise<void> {
  return recordStyles(db, [entry])
}

/**
 * The model's statistics from all its scored pairs: each style's mean and spread, and the scale
 * `k = 1 / (2σ)`, σ being the root mean square of the product vectors' lengths over √7 (a
 * vector of 8 numbers with mean 0 has 7 free ones). Written over the model's row; null, and
 * nothing written, when nothing is scored.
 */
export async function recomputeStyleStats(
  db: ProjectsDb,
  model: string,
): Promise<StyleStatsRow | null> {
  const scored = await db
    .select({ raw: catalogueStyleScores.raw })
    .from(catalogueStyleScores)
    .where(
      and(
        eq(catalogueStyleScores.model, model),
        eq(catalogueStyleScores.status, 'scored'),
      ),
    )
  // Rows written before the store refused them (NaN, an infinity, not 8 numbers) are left out.
  const rows = scored.flatMap(({ raw }) => {
    const numbers = raw?.map(Number)
    return isUsableRaw(numbers) ? [numbers] : []
  })
  if (rows.length === 0) return null
  const stats = styleStats(rows)
  const meanSquare =
    rows.reduce(
      (sum, raw) =>
        sum + productVector(raw, stats).reduce((a, x) => a + x * x, 0),
      0,
    ) / rows.length
  const sigma = Math.sqrt(meanSquare) / Math.sqrt(STYLE_IDS.length - 1)
  const row: StyleStatsRow = {
    model,
    mean: stats.mean,
    sd: stats.sd,
    k: sigma > 0 ? 1 / (2 * sigma) : 0,
    pictures: rows.length,
  }
  await db
    .insert(catalogueStyleStats)
    .values({ ...row, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: catalogueStyleStats.model,
      set: {
        mean: row.mean,
        sd: row.sd,
        k: row.k,
        pictures: row.pictures,
        updatedAt: new Date(),
      },
    })
  return row
}
