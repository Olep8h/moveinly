import { ThreeCanvas } from '@remotion/three'
import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { PlanView } from '../components/PlanView'
import { FRAME } from '../layout/frame'
import { EASE, msAt, progress, speedFor } from '../motion/time'
import { DRAWING, FLAT, itemsOf, VIEWS } from '../plan/flat'
import { drawnState } from '../plan/planState'
import { CameraRig } from '../three/CameraRig'
import { FlatModel } from '../three/FlatModel'
import { cameraOnTheWay } from '../three/cameraMoves'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 90
/** The app's model view: 45° high (`MODEL_FOV`). */
const FOV = 45
const T = { fade: 300, swingFrom: 120, swing: 1400 } as const
/** How far the camera goes round the flat over the scene (radians). */
const TURN = 0.38

/**
 * The plan tilts into 3D: the camera starts straight above, where the plan was on screen, swings
 * into the doll's-house view (the app's `cameraAt`) and slowly circles the furnished flat.
 */
export function ThreeDScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const { scene } = props.placed
  const speed = speedFor(NOMINAL_FRAMES, scene.durationInFrames)
  const ms = msAt(frame, speed)
  const endMs = msAt(scene.durationInFrames, speed)
  const viewport = VIEWS[scene.view ?? 'whole']
  const swing = progress(ms, T.swingFrom, T.swing, EASE.move)
  const view = cameraOnTheWay(
    viewport,
    DRAWING.bounds,
    { ...FRAME, fov: FOV },
    swing,
    TURN * (ms / endMs),
  )
  const plan2d = 1 - progress(ms, 0, T.fade, EASE.move)
  const furnished = itemsOf(scene.furnishing ?? 'full')
  return (
    <>
      <AbsoluteFill>
        <ThreeCanvas
          width={FRAME.width}
          height={FRAME.height}
          flat
          camera={{ fov: FOV, near: 0.05, far: 400 }}
        >
          <CameraRig view={view} />
          <FlatModel plan={FLAT} />
        </ThreeCanvas>
      </AbsoluteFill>
      {plan2d > 0 && (
        <AbsoluteFill style={{ opacity: plan2d }}>
          <PlanView
            drawing={DRAWING}
            viewport={viewport}
            state={drawnState(DRAWING, furnished)}
            locale={props.locale}
            grid={1}
          />
        </AbsoluteFill>
      )}
      <SceneCaption {...props} />
    </>
  )
}
