// Renders the films with a voice to `out/A1-vo-cs.mp4`, `out/A3-vo-cs.mp4`, or with the stand-in
// voice to `out/<film>-SCRATCH.mp4`, and a still of every page of subtitles.
//
//   pnpm vo:render [--scratch] [--only=A1-vo] [--stills-only] [--no-stills]
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { bundle } from '@remotion/bundler'
import { renderStill, selectComposition } from '@remotion/renderer'
import { FPS } from '../../src/motion/time'
import {
  compositionIdOf,
  noVoiceMessage,
  outputNameOf,
  soundPaths,
  VO_FILMS,
} from '../../src/voice/films'
import { PEAK_LIMIT_DB } from '../../src/voice/levels'
import { scheduleOf } from '../../src/voice/schedule'
import { scenePages } from '../../src/voice/subtitles'
import { webpackOverride } from '../../src/webpackOverride'
import { chromiumOptionsFor } from '../chromium'
import { renderFilm } from '../renderFilm'
import { loudnessOf } from './levelled'
import { filmsAsked, flag, run, SOUND, voiceAsked } from './options'
import type { VoFilmId } from '../../src/voice/films'
import type { VoiceFile } from '../../src/voice/voiceFile'
import type { VoVideoProps } from '../../src/voice/metadata'

/** A frame per page of subtitles: while its last word is said, most of the scene in place. */
function stillFrames(film: VoFilmId, sound: VoiceFile) {
  return scheduleOf(VO_FILMS[film].variant, sound.lines).flatMap(
    ({ placed, cues }, sceneIndex) =>
      scenePages(cues).map((page, index) => ({
        name: `${String(sceneIndex + 1).padStart(2, '0')}-${placed.scene.id}-${index + 1}`,
        frame:
          placed.from +
          Math.min(
            Math.ceil(
              (page.words[page.words.length - 1].startMs / 1000) * FPS,
            ) + 1,
            Math.ceil((page.untilMs / 1000) * FPS) - 1,
          ),
      })),
  )
}

run(async () => {
  const voice = voiceAsked()
  const films = filmsAsked()
  for (const film of films)
    if (!existsSync(path.join(SOUND, soundPaths(film, voice).voice)))
      throw new Error(noVoiceMessage(film, voice))

  const out = path.resolve('out')
  await mkdir(path.join(out, 'stills'), { recursive: true })
  console.log('Bundling…')
  const serveUrl = await bundle({
    entryPoint: path.resolve('src/index.ts'),
    webpackOverride,
    publicDir: SOUND,
  })
  const chromiumOptions = chromiumOptionsFor('angle')
  for (const film of films) {
    const name = outputNameOf(film, voice)
    const inputProps = { film, voice }
    const composition = await selectComposition({
      serveUrl,
      id: compositionIdOf(film),
      inputProps,
      chromiumOptions,
    })
    const { sound } = composition.props as VoVideoProps
    if (!sound) throw new Error(noVoiceMessage(film, voice))
    console.log(
      `${name}: ${composition.durationInFrames} frames, ${(composition.durationInFrames / FPS).toFixed(1)} s`,
    )
    if (!flag('no-stills'))
      for (const still of stillFrames(film, sound)) {
        await renderStill({
          serveUrl,
          composition,
          frame: still.frame,
          output: path.join(out, 'stills', `${name}-${still.name}.png`),
          inputProps,
          chromiumOptions,
          overwrite: true,
        })
        console.log(`  still ${name}-${still.name}.png`)
      }
    if (flag('stills-only')) continue
    const output = path.join(out, `${name}.mp4`)
    await renderFilm({
      serveUrl,
      composition,
      outputLocation: output,
      inputProps,
      chromiumOptions,
    })
    const { lufs, truePeakDb } = await loudnessOf(output)
    console.log(`  ${name}.mp4: ${lufs} LUFS, true peak ${truePeakDb} dB`)
    if (truePeakDb > PEAK_LIMIT_DB)
      throw new Error(`True peak over ${PEAK_LIMIT_DB} dB`)
  }
})
