// Renders every variant in every language to `out/<variant>-<locale>.mp4`, and a still of every
// scene to `out/stills/<variant>-<locale>-<nn>-<scene>.png`. Local files only.
//
//   pnpm render                          everything
//   pnpm render --stills-only            the stills
//   pnpm render --only=A2-cs             one composition (and its stills)
//   pnpm render --gl=swangle             software GL, if the GPU's is unstable
//   pnpm render --out=out/run2 --no-stills
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { bundle } from '@remotion/bundler'
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import { VARIANT_IDS } from '../src/script/scenes'
import { stillFrameOf, timelineOf } from '../src/script/timeline'
import { LOCALES } from '../src/text/messages'
import { webpackOverride } from '../src/webpackOverride'
import { chromiumOptionsFor } from './chromium'
import type { ChromiumOptions } from '@remotion/renderer'

const args = process.argv.slice(2)
const flag = (name: string) => args.includes(`--${name}`)
const option = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1]

const stillsOnly = flag('stills-only')
const withStills = !flag('no-stills')
const only = option('only')
const out = path.resolve(option('out') ?? 'out')
const gl = (option('gl') ?? 'angle') as ChromiumOptions['gl']

async function main() {
  console.log('Bundling…')
  const serveUrl = await bundle({
    entryPoint: path.resolve('src/index.ts'),
    webpackOverride,
  })
  const chromiumOptions = chromiumOptionsFor(gl)
  await mkdir(path.join(out, 'stills'), { recursive: true })

  for (const variant of VARIANT_IDS)
    for (const locale of LOCALES) {
      const id = `${variant}-${locale}`
      if (only && only !== id) continue
      const composition = await selectComposition({
        serveUrl,
        id,
        inputProps: { variant, locale },
        chromiumOptions,
      })
      if (withStills)
        for (const [index, placed] of timelineOf(variant).entries()) {
          const name = `${id}-${String(index + 1).padStart(2, '0')}-${placed.scene.id}.png`
          await renderStill({
            serveUrl,
            composition,
            frame: stillFrameOf(placed),
            output: path.join(out, 'stills', name),
            inputProps: { variant, locale },
            chromiumOptions,
            overwrite: true,
          })
          console.log(`  still ${name}`)
        }
      if (stillsOnly) continue
      const output = path.join(out, `${id}.mp4`)
      let last = -1
      await renderMedia({
        serveUrl,
        composition,
        codec: 'h264',
        crf: 18,
        pixelFormat: 'yuv420p',
        imageFormat: 'png',
        outputLocation: output,
        inputProps: { variant, locale },
        chromiumOptions,
        overwrite: true,
        onProgress: ({ progress }) => {
          const step = Math.floor(progress * 10)
          if (step !== last) {
            last = step
            process.stdout.write(`\r  ${id}.mp4 ${step * 10}%`)
          }
        },
      })
      console.log(`\r  ${id}.mp4 done`)
    }
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
