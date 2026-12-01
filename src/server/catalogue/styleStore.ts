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

/**
 * What scoring a pair gave. `scored` (with its 8 raw numbers) and `skipped` are final for the
 * model; `failed` counts an attempt and is due again after 1, 2, then 4 days.
 */
export async function recordStyle(
  db: ProjectsDb,
  entry: {
    pictureKey: string
    kind: string
    model: string
    status: 'scored' | 'skipped' | 'failed'
    raw?: number[]
    now: Date
  },
): Promise<void> {
  const { pictureKey, kind, model, status, now } = entry
  if (status === 'scored' && entry.raw?.length !== STYLE_IDS.length)
    throw new Error(`a scored picture needs ${STYLE_IDS.length} numbers`)
  const key = { pictureKey, kind, model }
  if (status === 'failed') {
    const at = now.toISOString()
    await db
      .insert(catalogueStyleScores)
      .values({
        ...key,
        status,
        attempts: 1,
        nextAttemptAt: sql`${at}::timestamptz + interval '1 day'`,
      })
      .onConflictDoUpdate({
        target: [
          catalogueStyleScores.pictureKey,
          catalogueStyleScores.kind,
          catalogueStyleScores.model,
        ],
        set: {
          status,
          raw: null,
          attempts: sql`${catalogueStyleScores.attempts} + 1`,
          // After the 2nd and 3rd failures: 2 and 4 days (2^attempts before this one); the 4th is the last.
          nextAttemptAt: sql`${at}::timestamptz + power(2, ${catalogueStyleScores.attempts}) * interval '1 day'`,
        },
      })
    return
  }
  const values = {
    status,
    raw: status === 'scored' ? (entry.raw ?? null) : null,
    scoredAt: now,
    nextAttemptAt: null,
  }
  await db
    .insert(catalogueStyleScores)
    .values({ ...key, ...values })
    .onConflictDoUpdate({
      target: [
        catalogueStyleScores.pictureKey,
        catalogueStyleScores.kind,
        catalogueStyleScores.model,
      ],
      set: values,
    })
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
  const rows = scored.flatMap(({ raw }) =>
    raw !== null && raw.length === STYLE_IDS.length ? [raw.map(Number)] : [],
  )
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
