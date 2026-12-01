// The nightly style scoring (B6, step 3): takes (picture, kind) pairs not scored yet by the model,
// fetches and embeds their pictures in batches, records each pair's 8 raw numbers (the cosines
// with each style's prompts for its kind, minus their mean), and works out the statistics at the
// end. Stops at a time budget; the rest waits for the next night. Pure over its dependencies: the
// script (scripts/catalogue/style-scores.ts) gives it the real model and downloads, tests a
// stand-in. See docs/superpowers/specs/2026-11-29-style-scores-design.md.
import { STYLE_IDS } from '#/domain'
import { photoKindOf } from './style/photoKind'
import { centre } from './style/styleMath'
import { promptsFor } from './style/stylePrompts'
import {
  isUsableRaw,
  recomputeStyleStats,
  recordStyles,
  takeStylePending,
} from './styleStore'
import type { ProjectsDb } from '#/server/projects/store'
import type { StylePending, StyleRecord } from './styleStore'

/**
 * A night's time for scoring: 90 minutes, so with the setup, the model's download and the
 * statistics the run ends well inside the job's 110-minute timeout.
 */
export const STYLE_BUDGET_MS = 90 * 60 * 1000

/** Pictures embedded at once. */
export const STYLE_BATCH = 16
/** Pairs taken from the queue at once. */
const TAKE = STYLE_BATCH * 8

export interface DecodedPicture {
  pixels: Uint8Array | Uint8ClampedArray
  width: number
  height: number
  channels: number
}

export interface StyleScoring {
  /** The model version string (`STYLE_MODEL`). */
  model: string
  /** Unit-length vectors of the pictures at these paths. */
  embedImages: (paths: string[]) => Promise<Float32Array[]>
  /** Unit-length vectors of these texts. */
  embedTexts: (texts: string[]) => Promise<Float32Array[]>
  /** The local file of a picture; null when it could not be fetched. */
  fetchPicture: (url: string) => Promise<string | null>
  /** A picture's pixels (small is enough); null when it cannot be decoded. */
  decode: (path: string) => Promise<DecodedPicture | null>
  /** Called when a fetched picture is no longer needed. */
  discard?: (path: string) => Promise<void>
  now: () => Date
  budgetMs: number
  seed: number
  log?: (line: string) => void
}

export interface StyleRun {
  scored: number
  skipped: number
  failed: number
}

/**
 * A stain swatch (Nejlevnějšínábytek: a square of wood texture standing for the product): no
 * white border and "moření" / "morenie" in the name. It gets no score.
 */
export function isStainSwatch(picture: DecodedPicture, name: string): boolean {
  return (
    /moření|morenie/i.test(name) &&
    photoKindOf(
      picture.pixels,
      picture.width,
      picture.height,
      picture.channels,
    ) === 'interior'
  )
}

const dot = (a: Float32Array, b: Float32Array) =>
  a.reduce((sum, value, index) => sum + value * b[index], 0)

/** The vectors of each style's prompts for a kind, averaged and scaled to length 1, in `STYLE_IDS` order. */
async function styleTexts(
  embedTexts: StyleScoring['embedTexts'],
  kind: string,
): Promise<Float32Array[]> {
  const prompts = STYLE_IDS.map((style) => promptsFor(style, kind))
  const vectors = await embedTexts(prompts.flat())
  let at = 0
  return prompts.map((list) => {
    const own = vectors.slice(at, at + list.length)
    at += list.length
    const sum = own[0].map((_, index) =>
      own.reduce((total, vector) => total + vector[index], 0),
    )
    const length = Math.hypot(...sum) || 1
    return sum.map((value) => value / length)
  })
}

/** The pictures' vectors; a batch the model refuses is embedded one by one, so one bad picture fails alone. */
async function embedEach(
  embedImages: StyleScoring['embedImages'],
  paths: string[],
): Promise<Array<Float32Array | null>> {
  try {
    return await embedImages(paths)
  } catch {
    return Promise.all(
      paths.map((path) =>
        embedImages([path]).then(
          ([vector]) => vector,
          () => null,
        ),
      ),
    )
  }
}

export async function runStyleScores(
  db: ProjectsDb,
  deps: StyleScoring,
): Promise<StyleRun> {
  const started = deps.now().getTime()
  const spent = () => deps.now().getTime() - started >= deps.budgetMs
  const run: StyleRun = { scored: 0, skipped: 0, failed: 0 }
  const texts = new Map<string, Promise<Float32Array[]>>()
  const textsOf = (kind: string) => {
    let found = texts.get(kind)
    if (!found) {
      found = styleTexts(deps.embedTexts, kind)
      texts.set(kind, found)
    }
    return found
  }
  /** A batch's results, written at once. */
  const results: StyleRecord[] = []
  const record = (
    pair: StylePending,
    given: 'scored' | 'skipped' | 'failed',
    raw?: number[],
  ) => {
    // Numbers the model gave as NaN (or not 8 of them) fail the picture, as the store records it.
    const status = given === 'scored' && !isUsableRaw(raw) ? 'failed' : given
    run[status]++
    results.push({
      pictureKey: pair.pictureKey,
      kind: pair.kind,
      model: deps.model,
      status,
      raw: status === 'scored' ? raw : undefined,
      now: deps.now(),
    })
  }

  const scoreBatch = async (batch: StylePending[]) => {
    const fetched = await Promise.all(
      batch.map(async (pair) => {
        const path = await deps.fetchPicture(pair.imageUrl).catch(() => null)
        if (path === null) return { pair, path, use: 'failed' as const }
        const picture = await deps.decode(path).catch(() => null)
        if (picture === null) return { pair, path, use: 'failed' as const }
        if (isStainSwatch(picture, pair.name))
          return { pair, path, use: 'skipped' as const }
        return { pair, path, use: 'embed' as const }
      }),
    )
    const toEmbed = fetched.filter((item) => item.use === 'embed')
    const vectors = await embedEach(
      deps.embedImages,
      toEmbed.map((item) => item.path),
    )
    for (const item of fetched)
      if (item.use !== 'embed') record(item.pair, item.use)
    for (const [index, item] of toEmbed.entries()) {
      const image = vectors[index]
      if (!image) {
        record(item.pair, 'failed')
        continue
      }
      const styles = await textsOf(item.pair.kind)
      record(
        item.pair,
        'scored',
        centre(styles.map((text) => dot(image, text))),
      )
    }
    await recordStyles(db, results.splice(0))
    for (const { path } of fetched)
      if (path !== null) await deps.discard?.(path)
  }

  const finish = () => recomputeStyleStats(db, deps.model)
  try {
    outer: while (!spent()) {
      const pending = await takeStylePending(
        db,
        deps.model,
        TAKE,
        deps.now(),
        deps.seed,
      )
      if (pending.length === 0) break
      for (let at = 0; at < pending.length; at += STYLE_BATCH) {
        if (spent()) break outer
        await scoreBatch(pending.slice(at, at + STYLE_BATCH))
      }
      deps.log?.(
        `style scores: ${run.scored} scored, ${run.skipped} skipped, ${run.failed} failed`,
      )
    }
  } catch (error) {
    // What was scored before the failure still counts in the statistics; the failure is the one to tell.
    await finish().catch(() => null)
    throw error
  }
  await finish()
  return run
}
