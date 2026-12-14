import { useCurrentFrame } from 'remotion'
import { mmToPx } from '#/domain'
import { PlanView } from '../components/PlanView'
import { SheetPicture } from '../components/SheetPicture'
import { StepBar } from '../components/StepBar'
import { EASE, msAt, progress, speedFor } from '../motion/time'
import { drawnAt } from '../plan/drawTimeline'
import { DRAWING, VIEWS } from '../plan/flat'
import { SHEET_CROP } from '../plan/sheet'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 60
/** The draft's walls are drawn faster than a hand-drawn plan: they come from the reading. */
const DRAW_SPEED = 2.4
const EXIT_MS = 260

/**
 * The draft over the picture, as on the guided page's check step: the clean plan draws itself
 * over the cropped sheet, which then fades, leaving the plan with its rooms named.
 */
export function DraftScene(props: SceneProps) {
  const { scene } = props.placed
  const speed = speedFor(NOMINAL_FRAMES, scene.durationInFrames)
  const ms = msAt(useCurrentFrame(), speed)
  const endMs = msAt(scene.durationInFrames, speed)
  // The picture goes once the plan is drawn, also when the scene is held longer: the names on the
  // two would stand over each other.
  const pictureGoesMs = Math.min(endMs, msAt(NOMINAL_FRAMES)) - 700
  const viewport = VIEWS.whole
  const topLeft = mmToPx({ x: SHEET_CROP.minX, y: SHEET_CROP.minY }, viewport)
  const bottomRight = mmToPx(
    { x: SHEET_CROP.maxX, y: SHEET_CROP.maxY },
    viewport,
  )
  const picture =
    1 -
    0.55 * progress(ms, 150, 400, EASE.move) -
    0.45 * progress(ms, pictureGoesMs, 450, EASE.move)
  const steps =
    progress(ms, 0, 200) *
    (1 - progress(ms, endMs - EXIT_MS, EXIT_MS, EASE.move))
  return (
    <>
      <PlanView
        drawing={DRAWING}
        viewport={viewport}
        state={drawnAt(DRAWING, ms * DRAW_SPEED)}
        locale={props.locale}
        grid={progress(ms, 0, 400)}
      />
      <div
        style={{
          position: 'absolute',
          left: topLeft.x,
          top: topLeft.y,
          opacity: picture,
          mixBlendMode: 'multiply',
        }}
      >
        <SheetPicture
          locale={props.locale}
          area={SHEET_CROP}
          width={bottomRight.x - topLeft.x}
          height={bottomRight.y - topLeft.y}
        />
      </div>
      <div style={{ position: 'absolute', left: 64, top: 420, opacity: steps }}>
        <StepBar locale={props.locale} current={3} />
      </div>
      <SceneCaption {...props} />
    </>
  )
}
