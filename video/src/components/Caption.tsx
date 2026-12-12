import { useCurrentFrame } from 'remotion'
import { CAPTION } from '../layout/frame'
import { EASE, msAt, progress } from '../motion/time'

const ENTER_MS = 420
const WORD_STAGGER_MS = 45
const EXIT_MS = 240

/**
 * A scene's line at the top: big, bold, readable without sound (and later a narrator's subtitle).
 * Its words rise in one after another; it rises out at the scene's end. A caption the scene
 * before already showed stays as it is, and one the next scene shows does not go.
 */
export function Caption(props: {
  text: string
  durationInFrames: number
  stays: boolean
  goesOn: boolean
}) {
  const ms = msAt(useCurrentFrame())
  const endMs = msAt(props.durationInFrames)
  const out = props.goesOn
    ? 0
    : progress(ms, endMs - EXIT_MS, EXIT_MS, EASE.move)
  const words = props.text.split(' ')
  return (
    <div
      style={{
        position: 'absolute',
        left: CAPTION.x,
        top: CAPTION.y,
        width: CAPTION.width,
        fontSize: 76,
        fontWeight: 700,
        letterSpacing: '-0.03em',
        lineHeight: 1.08,
        opacity: 1 - out,
        translate: `0 ${-24 * out}px`,
      }}
    >
      {words.map((word, index) => {
        const shown = props.stays
          ? 1
          : progress(ms, 60 + index * WORD_STAGGER_MS, ENTER_MS, EASE.enter)
        return (
          <span
            key={index}
            style={{
              display: 'inline-block',
              opacity: shown,
              translate: `0 ${(1 - shown) * 36}px`,
              marginRight: '0.24em',
            }}
          >
            {word}
          </span>
        )
      })}
    </div>
  )
}
