// One MP4, with the settings every film has.
import path from 'node:path'
import { renderMedia } from '@remotion/renderer'
import type { RenderMediaOptions } from '@remotion/renderer'

export async function renderFilm(
  options: Pick<
    RenderMediaOptions,
    'serveUrl' | 'composition' | 'inputProps' | 'chromiumOptions'
  > & { outputLocation: string },
) {
  const name = path.basename(options.outputLocation)
  let last = -1
  await renderMedia({
    ...options,
    codec: 'h264',
    crf: 18,
    pixelFormat: 'yuv420p',
    imageFormat: 'png',
    overwrite: true,
    onProgress: ({ progress }) => {
      const step = Math.floor(progress * 10)
      if (step !== last) {
        last = step
        process.stdout.write(`\r  ${name} ${step * 10}%`)
      }
    },
  })
  console.log(`\r  ${name} done`)
}
