import { useCurrentFrame } from 'remotion'
import { WordmarkDrawing } from '../components/WordmarkDrawing'
import { SAFE } from '../layout/frame'
import { EASE, msAt, progress } from '../motion/time'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import type { SceneProps } from './types'

const LOGO_WIDTH = 700
const T = { logo: 0, line: 420, url: 760, claim: 900 } as const

/**
 * The end: the wordmark comes in, its dimension line draws itself under "in", then the address
 * and the claim. It stays to the end so the name is read.
 */
export function EndCardScene(props: SceneProps) {
  const ms = msAt(useCurrentFrame())
  const { texts } = props.placed.scene
  const logo = progress(ms, T.logo, 500, EASE.enter)
  const rise = (start: number) => {
    const shown = progress(ms, start, 420, EASE.enter)
    return { opacity: shown, translate: `0 ${(1 - shown) * 28}px` }
  }
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.x,
        width: SAFE.width,
        top: 620,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
      }}
    >
      <div style={{ opacity: logo, translate: `0 ${(1 - logo) * 36}px` }}>
        <WordmarkDrawing
          width={LOGO_WIDTH}
          line={progress(ms, T.line, 520, EASE.enter)}
        />
      </div>
      {texts.url && (
        <div
          style={{
            marginTop: 56,
            fontSize: 52,
            fontWeight: 600,
            color: COLORS.accent,
            letterSpacing: '-0.01em',
            ...rise(T.url),
          }}
        >
          {message(props.locale, texts.url)}
        </div>
      )}
      {texts.claim && (
        <div
          style={{
            marginTop: 28,
            fontSize: 46,
            fontWeight: 500,
            color: COLORS.body,
            lineHeight: 1.25,
            maxWidth: 760,
            textWrap: 'balance',
            ...rise(T.claim),
          }}
        >
          {message(props.locale, texts.claim)}
        </div>
      )}
    </div>
  )
}
