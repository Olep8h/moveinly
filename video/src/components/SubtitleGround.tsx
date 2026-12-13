import { AbsoluteFill } from 'remotion'
import { PLAN_FADE } from '../layout/frame'
import { COLORS } from '../theme'

/**
 * The paper under the subtitles where the picture runs to the top of the frame: the 3D camera
 * starts close over the flat. It ends as the plan's own fade does (`PLAN_FADE`).
 */
export function SubtitleGround() {
  return (
    <AbsoluteFill
      style={{
        backgroundImage: `linear-gradient(${COLORS.ground} ${PLAN_FADE.from}px, transparent ${PLAN_FADE.to}px)`,
      }}
    />
  )
}
