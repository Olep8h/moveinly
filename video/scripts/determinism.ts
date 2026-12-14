// Renders every frame of one composition twice as PNG and compares them byte for byte, so a
// difference is found where it starts (an MP4's encoder carries one changed frame into the next
// ones). Prints the result for the README.
//
//   pnpm determinism                    A1-cs (it has every kind of A1's scenes, 3D included)
//   pnpm determinism A3-en --gl=swangle
//   pnpm determinism A1-vo-cs --scratch  a film with a voice (`vo/README.md`), its pictures
import { createHash } from 'node:crypto'
import { readdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { bundle } from '@remotion/bundler'
import { renderFrames, selectComposition } from '@remotion/renderer'
import { compositionIdOf, VO_FILM_IDS } from '../src/voice/films'
import { webpackOverride } from '../src/webpackOverride'
import { chromiumOptionsFor } from './chromium'
import type { ChromiumOptions } from '@remotion/renderer'

const args = process.argv.slice(2)
const id = args.find((arg) => !arg.startsWith('--')) ?? 'A1-cs'
const option = (name: string) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1]
const concurrencyOption = option('concurrency')
const concurrency = concurrencyOption ? Number(concurrencyOption) : null
const range = option('frames')?.split('-').map(Number) as
  [number, number] | undefined
const gl = (option('gl') ?? 'angle') as ChromiumOptions['gl']
const voiced = VO_FILM_IDS.find((film) => compositionIdOf(film) === id)
const [variant, locale] = id.split('-')
const root = path.resolve('out/determinism')

async function hashes(folder: string): Promise<string[]> {
  const files = (await readdir(folder))
    .filter((file) => file.endsWith('.png'))
    .sort()
  return Promise.all(
    files.map(async (file) =>
      createHash('sha256')
        .update(await readFile(path.join(folder, file)))
        .digest('hex'),
    ),
  )
}

async function main() {
  await rm(root, { recursive: true, force: true })
  const serveUrl = await bundle({
    entryPoint: path.resolve('src/index.ts'),
    webpackOverride,
    publicDir: path.resolve('vo/out'),
  })
  const inputProps = voiced
    ? { film: voiced, voice: args.includes('--scratch') ? 'SCRATCH' : 'final' }
    : { variant, locale }
  const chromiumOptions = chromiumOptionsFor(gl)
  const composition = await selectComposition({
    serveUrl,
    id,
    inputProps,
    chromiumOptions,
  })
  const runs: string[][] = []
  for (const run of ['run-1', 'run-2']) {
    const outputDir = path.join(root, run)
    await renderFrames({
      serveUrl,
      composition,
      inputProps,
      chromiumOptions,
      imageFormat: 'png',
      concurrency,
      frameRange: range ?? null,
      outputDir,
      onStart: () =>
        console.log(
          `${id} ${run}: rendering ${composition.durationInFrames} frames`,
        ),
      onFrameUpdate: () => undefined,
    })
    runs.push(await hashes(outputDir))
  }
  const [first, second] = runs
  const differing = first
    .map((hash, frame) => (hash === second[frame] ? null : frame))
    .filter((frame) => frame !== null)
  console.log(
    `${id} (gl ${gl}, concurrency ${concurrency ?? 'default'}${range ? `, frames ${range.join('-')}` : ''}): ${first.length} and ${second.length} frames, ${differing.length} differ` +
      (differing.length ? `: ${differing.join(', ')}` : ''),
  )
  process.exit(differing.length === 0 && first.length === second.length ? 0 : 1)
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
