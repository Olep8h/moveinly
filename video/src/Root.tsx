import { Composition } from 'remotion'
import { Video } from './Video'
import { VoVideo } from './VoVideo'
import { FRAME } from './layout/frame'
import { FPS } from './motion/time'
import { VARIANT_IDS } from './script/scenes'
import { durationOf } from './script/timeline'
import { LOCALES } from './text/messages'
import { compositionIdOf, VO_FILM_IDS } from './voice/films'
import { voMetadata } from './voice/metadata'
import './fonts'

/**
 * Every variant in every language: `A1-cs`, `A1-en`, `A2-cs`... and the Czech films with a voice,
 * `A1-vo-cs` and `A3-vo-cs` (as long as their sound: `voMetadata`).
 */
export function Root() {
  return (
    <>
      {VARIANT_IDS.flatMap((variant) =>
        LOCALES.map((locale) => (
          <Composition
            key={`${variant}-${locale}`}
            id={`${variant}-${locale}`}
            component={Video}
            durationInFrames={durationOf(variant)}
            fps={FPS}
            width={FRAME.width}
            height={FRAME.height}
            defaultProps={{ variant, locale }}
          />
        )),
      )}
      {VO_FILM_IDS.map((film) => (
        <Composition
          key={film}
          id={compositionIdOf(film)}
          component={VoVideo}
          calculateMetadata={voMetadata}
          fps={FPS}
          width={FRAME.width}
          height={FRAME.height}
          defaultProps={{ film, voice: 'final' as const, sound: null }}
        />
      ))}
    </>
  )
}
