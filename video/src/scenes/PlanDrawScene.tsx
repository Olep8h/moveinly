import { useCurrentFrame } from 'remotion'
import { PlanView } from '../components/PlanView'
import { FRAME } from '../layout/frame'
import { viewBetween } from '../layout/views'
import { EASE, msAt, progress, speedFor } from '../motion/time'
import { DRAW, drawnAt } from '../plan/drawTimeline'
import { DRAWING, VIEWS } from '../plan/flat'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

/** The time the drawing is written for; a shorter scene plays it faster. */
const NOMINAL_FRAMES = 120
/** The view starts a little closer and settles on the whole flat. */
const PUSH = 1.06

/** The flat's plan draws itself under the caption. */
export function PlanDrawScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const ms = msAt(
    frame,
    speedFor(NOMINAL_FRAMES, props.placed.scene.durationInFrames),
  )
  const settle = progress(ms, 0, 2400, EASE.move)
  const start = { ...VIEWS.whole, scale: VIEWS.whole.scale * PUSH }
  const viewport = viewBetween(
    {
      ...start,
      offsetX: FRAME.width / 2 - (FRAME.width / 2 - VIEWS.whole.offsetX) * PUSH,
      offsetY:
        FRAME.height / 2 - (FRAME.height / 2 - VIEWS.whole.offsetY) * PUSH,
    },
    VIEWS.whole,
    settle,
    { x: 0, y: 0, ...FRAME },
  )
  return (
    <>
      <PlanView
        drawing={DRAWING}
        viewport={viewport}
        state={drawnAt(DRAWING, ms)}
        locale={props.locale}
        grid={progress(ms, DRAW.grid.start, DRAW.grid.duration)}
      />
      <SceneCaption {...props} />
    </>
  )
}
