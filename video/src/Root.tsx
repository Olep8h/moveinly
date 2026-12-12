import { Composition } from 'remotion'
import { Video } from './Video'
import { FRAME } from './layout/frame'
import { FPS } from './motion/time'
import { VARIANT_IDS } from './script/scenes'
import { durationOf } from './script/timeline'
import { LOCALES } from './text/messages'
import './fonts'

/** Every variant in every language: `A1-cs`, `A1-en`, `A2-cs`... */
export function Root() {
  return VARIANT_IDS.flatMap((variant) =>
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
  )
}
