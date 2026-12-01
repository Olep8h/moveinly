// The real dependencies of the style scoring (B6, step 3): CLIP base fp32 as measured, and
// pictures fetched politely (two at a time per host, half a second between requests to one
// host) into a temporary folder that `close` deletes. Used by the nightly job and the demo.
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RawImage, env } from '@huggingface/transformers'
import { hostLanes } from '#/server/catalogue/hostLanes'
import { PAGE_AGENT } from '#/server/catalogue/pageSizes'
import { readPictureBody } from '#/server/catalogue/pictureBody'
import { STYLE_LIBRARY_VERSION } from '#/server/catalogue/styleModel'
import { VARIANTS, loadVariant } from './models'
import type { StyleScoring } from '#/server/catalogue/styleScores'

/** A picture larger than this is not a product picture. */
const MAX_PICTURE_BYTES = 15_000_000

export type RealScoring = Pick<
  StyleScoring,
  'embedImages' | 'embedTexts' | 'fetchPicture' | 'decode' | 'discard'
> & { close: () => Promise<void> }

export async function realScoring(): Promise<RealScoring> {
  // The scores are only comparable with the measurement's under the same library version.
  if (env.version !== STYLE_LIBRARY_VERSION)
    throw new Error(
      `@huggingface/transformers is ${env.version}, the scores need ${STYLE_LIBRARY_VERSION}`,
    )
  const variant = VARIANTS.find((each) => each.id === 'clip-fp32')
  if (!variant) throw new Error('no clip-fp32 variant')
  const model = await loadVariant(variant)
  const dir = await mkdtemp(join(tmpdir(), 'moveinly-style-'))
  const polite = hostLanes({
    perHost: 2,
    pauseMs: 500,
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  })
  let count = 0
  return {
    embedImages: model.images,
    embedTexts: model.texts,
    fetchPicture: (url) =>
      polite(url, async () => {
        try {
          const response = await fetch(url, {
            headers: { 'user-agent': PAGE_AGENT },
            signal: AbortSignal.timeout(30_000),
          })
          if (!response.ok) {
            await response.body?.cancel().catch(() => undefined)
            return null
          }
          // Refused by its stated length first, and never read past the cap.
          const bytes = await readPictureBody(response, MAX_PICTURE_BYTES)
          if (bytes === null) return null
          // A name of its own per download: one picture can be in a batch twice (two kinds).
          const path = join(
            dir,
            `${count++}-${createHash('sha1').update(url).digest('hex')}`,
          )
          await writeFile(path, bytes)
          return path
        } catch {
          return null
        }
      }),
    decode: async (path) => {
      try {
        const picture = await (await RawImage.read(path)).resize(200, 200)
        return {
          pixels: picture.data,
          width: picture.width,
          height: picture.height,
          channels: picture.channels,
        }
      } catch {
        return null
      }
    },
    discard: (path) => rm(path, { force: true }),
    close: () => rm(dir, { recursive: true, force: true }),
  }
}
