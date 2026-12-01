// The taste score in SQL, for each catalogue row: it must equal `tasteMatch` (tests check it).
// Palette and materials from the profile's numbers; the style part from the picture's scored raw
// numbers (B6, step 3), the model's statistics and the profile's unit vector, all written out as
// numbers, so the database does 8 products and a sum per row. Before the first statistics, or
// for a product without scores, the style part is neutral.
// See docs/superpowers/specs/2026-11-29-style-scores-design.md.
import { sql } from 'drizzle-orm'
import {
  MATERIAL_IDS,
  NEUTRAL_STYLE,
  PALETTE_IDS,
  STYLE_IDS,
  TASTE_WEIGHTS,
  materialsMean,
  paletteMean,
  productStyleVector,
  profileStyleUnit,
} from '#/domain'
import { STYLE_MODEL } from './styleModel'
import type { SQL } from 'drizzle-orm'
import type { TasteProfile } from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'

/** A model's statistics as the search uses them. */
export interface StyleScale {
  mean: number[]
  sd: number[]
  k: number
}

const rowsOf = <T>(result: unknown): T[] =>
  Array.isArray(result) ? (result as T[]) : (result as { rows: T[] }).rows

const isVector = (value: unknown): value is number[] =>
  Array.isArray(value) &&
  value.length === STYLE_IDS.length &&
  value.every((each) => each !== null && Number.isFinite(Number(each)))

/** Postgres's "undefined_table", directly or as the cause of a driver's wrapped error. */
function isUndefinedTable(error: unknown): boolean {
  for (let each = error, depth = 0; each && depth < 4; depth++) {
    if ((each as { code?: unknown }).code === '42P01') return true
    each = (each as { cause?: unknown }).cause
  }
  return false
}

/**
 * The model's statistics (one small row); null before the first run or when they are unusable.
 * Also null where migration 0006 has not been applied yet (no `catalogue_style_stats`): the
 * style part is then neutral everywhere and nothing reads the scores' table or `picture_key`.
 * Any other error is passed on.
 */
export async function readStyleScale(
  db: ProjectsDb,
  model = STYLE_MODEL,
): Promise<StyleScale | null> {
  let result: unknown
  try {
    result = await db.execute(sql`
      select mean::float8[] as mean, sd::float8[] as sd, k::float8 as k
      from catalogue_style_stats where model = ${model}
    `)
  } catch (error) {
    if (isUndefinedTable(error)) return null
    throw error
  }
  const row = rowsOf<{ mean: unknown; sd: unknown; k: unknown }>(result).at(0)
  if (row === undefined || !isVector(row.mean) || !isVector(row.sd)) return null
  const scale = {
    mean: row.mean.map(Number),
    sd: row.sd.map(Number),
    k: Number(row.k),
  }
  if (!Number.isFinite(scale.k) || scale.sd.some((sd) => !(sd > 0))) return null
  return scale
}

/**
 * The scored raw numbers of a row's picture for its kind (`float8[]`, null without), as a
 * subquery on the primary key; null for every row without statistics.
 */
export function styleRawOf(
  table: SQL,
  scale: StyleScale | null,
  model = STYLE_MODEL,
): SQL {
  if (scale === null) return sql`null::float8[]`
  return sql`(select scores.raw::float8[] from catalogue_style_scores scores
    where scores.picture_key = ${table}.picture_key and scores.kind = ${table}.kind
      and scores.model = ${model} and scores.status = 'scored')`
}

/** A row's style vector for `tasteMatch`, from what `styleRawOf` gave. */
export function styleVectorOf(
  raw: unknown,
  scale: StyleScale | null,
): number[] | null {
  if (scale === null || !isVector(raw)) return null
  return productStyleVector(raw.map(Number), scale)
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

/**
 * `stylePart` in SQL over a `float8[]` of raw numbers. The profile's unit vector has mean 0, so
 * its dot product with the centred vector is the one with `(raw − mean) / sd`: a linear sum whose
 * coefficients are worked out here.
 */
function stylePartOf(
  raw: SQL,
  profile: TasteProfile,
  scale: StyleScale | null,
): SQL {
  const unit = profileStyleUnit(profile)
  if (unit === null || scale === null || scale.k === 0)
    return sql`${NEUTRAL_STYLE}::float8`
  const weights = unit.map((value, index) => value / scale.sd[index])
  const offset = -weights.reduce(
    (sum, weight, index) => sum + weight * scale.mean[index],
    0,
  )
  const terms = weights.map(
    (weight, index) => sql`${weight}::float8 * ${raw}[${index + 1}]`,
  )
  const dot = sql`(${offset}::float8 + ${sql.join(terms, sql` + `)})`
  // `least` and `greatest` skip nulls: a row without scores is neutral by its own case. So is a
  // row `styleVectorOf` refuses (not 8 numbers, a null, NaN or an infinity), so SQL equals TS.
  return sql`(case when ${raw} is null or array_length(${raw}, 1) is distinct from ${STYLE_IDS.length}
      or array_position(${raw}, null) is not null
      or 'NaN'::float8 = any(${raw}) or 'Infinity'::float8 = any(${raw}) or '-Infinity'::float8 = any(${raw})
    then ${NEUTRAL_STYLE}::float8
    else ${NEUTRAL_STYLE}::float8 + 0.5::float8 * greatest(-1::float8, least(1::float8, ${scale.k}::float8 * ${dot})) end)`
}

/** `tasteMatch` in SQL over the columns `palette`, `tag_materials` and `style_raw`. */
export function tasteScoreOf(
  profile: TasteProfile | null,
  scale: StyleScale | null,
): SQL {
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
  const total = sql`${TASTE_WEIGHTS.style}::float8 * ${stylePartOf(sql`style_raw`, profile, scale)}
    + ${TASTE_WEIGHTS.palette}::float8 * ${palette}
    + ${TASTE_WEIGHTS.materials}::float8 * ${materials}`
  return sql`round((${total})::numeric, 6)::float8`
}
