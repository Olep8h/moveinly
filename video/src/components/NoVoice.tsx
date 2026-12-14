import { AbsoluteFill, cancelRender, getRemotionEnvironment } from 'remotion'
import { SAFE } from '../layout/frame'
import { COLORS } from '../theme'

/** A film whose sound is not there: says so in the Studio, and stops a render with the same words. */
export function NoVoice(props: { message: string }) {
  if (getRemotionEnvironment().isRendering)
    cancelRender(new Error(props.message))
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: SAFE.x,
          top: 640,
          width: SAFE.width,
          fontSize: 44,
          lineHeight: 1.35,
          color: COLORS.danger,
        }}
      >
        {props.message}
      </div>
    </AbsoluteFill>
  )
}
