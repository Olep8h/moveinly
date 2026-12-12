import { useCurrentFrame } from 'remotion'
import { SAFE } from '../layout/frame'
import { EASE, msAt, progress, springFrom, SPRING } from '../motion/time'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import type { SceneProps } from './types'

/** When the first line starts typing and how fast (ms a character). */
const TYPE_FROM = 120
const TYPE_EACH = 38
const SECOND_AFTER = 140
const EXIT_MS = 260
/** A text cursor blinks twice a second. */
const BLINK_MS = 500

/**
 * The hook: a blank page with a blinking cursor; the first line types itself in the first half
 * second, the second lands under it in blue. Moves and reads in the first second.
 */
export function HookScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const ms = msAt(frame)
  const { scene } = props.placed
  const line1 = scene.texts.line1
    ? message(props.locale, scene.texts.line1)
    : ''
  const line2 = scene.texts.line2
    ? message(props.locale, scene.texts.line2)
    : ''
  const typed = Math.max(
    0,
    Math.min(line1.length, Math.floor((ms - TYPE_FROM) / TYPE_EACH)),
  )
  const typedEnd = TYPE_FROM + line1.length * TYPE_EACH
  const second = springFrom(ms, typedEnd + SECOND_AFTER, SPRING.land)
  const secondShown = ms >= typedEnd + SECOND_AFTER
  const blinkOn = Math.floor(ms / BLINK_MS) % 2 === 0
  const typing = ms > TYPE_FROM && typed < line1.length
  const endMs = msAt(scene.durationInFrames)
  const out = progress(ms, endMs - EXIT_MS, EXIT_MS, EASE.move)
  const cursor = (
    <span
      style={{
        display: 'inline-block',
        width: 7,
        height: '0.86em',
        marginLeft: 6,
        translate: '0 0.1em',
        backgroundColor: COLORS.ink,
        opacity: typing || blinkOn ? 1 : 0,
      }}
    />
  )
  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.x,
        top: 640,
        width: SAFE.width,
        fontSize: 104,
        fontWeight: 700,
        letterSpacing: '-0.04em',
        lineHeight: 1.04,
        opacity: 1 - out,
        translate: `0 ${-80 * out}px`,
      }}
    >
      <div style={{ minHeight: '1.04em' }}>
        {line1.slice(0, typed)}
        {!secondShown && cursor}
      </div>
      <div
        style={{
          color: COLORS.accent,
          opacity: secondShown ? Math.min(1, second * 1.5) : 0,
          translate: `0 ${(1 - second) * 40}px`,
          scale: String(0.96 + 0.04 * second),
          transformOrigin: 'left center',
        }}
      >
        {line2}
        {secondShown && cursor}
      </div>
    </div>
  )
}
