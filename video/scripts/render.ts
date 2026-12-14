// Renders every variant in every language to `out/<variant>-<locale>.mp4`, and a still of every
// scene to `out/stills/<variant>-<locale>-<nn>-<scene>.png`. Local files only.
//
//   pnpm render                          everything
//   pnpm render --stills-only            the stills
//   pnpm render --only=A2-cs             one composition (and its stills)
//   pnpm render --gl=swangle             software GL, if the GPU's is unstable
//   pnpm render --out=out/run2 --no-stills
//   pnpm render --only=A1-cs --music=lofi.mp3 [--music-from=12.5] [--bpm=90] [--name=late]
//                                        with music from `music/`, to `out/A1-cs-lofi.mp4`
//                                        (or `out/A1-cs-late.mp4`)
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import { VARIANT_IDS } from '../src/script/scenes'
import { durationOf, stillFrameOf, timelineOf } from '../src/script/timeline'
import { LOCALES } from '../src/text/messages'
import { webpackOverride } from '../src/webpackOverride'
import { chromiumOptionsFor } from './chromium'
import { filmLoudness, MUSIC_FOLDER, musicAsked } from './music'
import { renderFilm } from './renderFilm'
import type { ChromiumOptions } from '@remotion/renderer'
import type { VideoProps } from '../src/Video'

const args = process.argv.slice(2)
const flag = (name: string) => args.includes(`--${name}`)
const option = (name: string) =>
  args
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=')

const stillsOnly = flag('stills-only')
const withStills = !flag('no-stills')
const only = option('only')
const out = path.resolve(option('out') ?? 'out')
const gl = (option('gl') ?? 'angle') as ChromiumOptions['gl']

async function main() {
  const track = musicAsked(option)
  console.log('Bundling…')
  const serveUrl = await bundle({
    entryPoint: path.resolve('src/index.ts'),
    webpackOverride,
    ...(track ? { publicDir: MUSIC_FOLDER } : {}),
  })
  const chromiumOptions = chromiumOptionsFor(gl)
  await mkdir(path.join(out, 'stills'), { recursive: true })

  for (const variant of VARIANT_IDS)
    for (const locale of LOCALES) {
      const id = `${variant}-${locale}`
      if (only && only !== id) continue
      const inputProps: VideoProps = { variant, locale }
      if (track) inputProps.music = await track.forFilm(durationOf(variant))
      const filmName = track ? `${id}-${track.name}` : id
      const composition = await selectComposition({
        serveUrl,
        id,
        inputProps,
        chromiumOptions,
      })
      if (withStills)
        for (const [index, placed] of timelineOf(variant).entries()) {
          const name = `${filmName}-${String(index + 1).padStart(2, '0')}-${placed.scene.id}.png`
          await renderStill({
            serveUrl,
            composition,
            frame: stillFrameOf(placed),
            output: path.join(out, 'stills', name),
            inputProps,
            chromiumOptions,
            overwrite: true,
          })
          console.log(`  still ${name}`)
        }
      if (stillsOnly) continue
      const output = path.join(out, `${filmName}.mp4`)
      await renderFilm({
        serveUrl,
        composition,
        outputLocation: output,
        inputProps,
        chromiumOptions,
      })
      if (track) console.log(`  ${await filmLoudness(output)}`)
    }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
