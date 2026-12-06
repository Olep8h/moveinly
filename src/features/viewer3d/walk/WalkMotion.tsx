import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { PerspectiveCamera, Vector3 } from 'three'
import { LOOK_AHEAD } from './walkCamera'
import { fovStep, fovTarget } from './walkFov'
import { walkFrame } from './walkFrame'
import type { Walk } from './useWalk'
import type { WalkKey } from './walkCamera'
import type { OrbitControls } from '@react-three/drei'
import type { ComponentRef, RefObject } from 'react'

type Controls = ComponentRef<typeof OrbitControls>

/** The field of view eases by at most this much time per frame, seconds (walking: `walkFrame`). */
const MAX_FOV_FRAME = 0.1

/**
 * Inside the 3D canvas: while walking keys are held, each frame walks and turns the camera by the
 * time it took, sliding along walls and furniture (`walkFrame`), and asks for the next frame.
 */
export function WalkMotion(props: {
  walk: Walk
  controlsRef: RefObject<Controls | null>
}) {
  const { walk, controlsRef } = props
  const invalidate = useThree((state) => state.invalidate)
  const gl = useThree((state) => state.gl)
  const camera = useThree((state) => state.camera as PerspectiveCamera)
  // The field of view the canvas has, for the tests (and changed per frame below).
  useEffect(() => {
    gl.domElement.dataset.fov = String(Math.round(camera.fov))
  }, [gl, camera])
  const { markReady } = walk
  useEffect(() => {
    walk.invalidateRef.current = invalidate
    // Mounted after the controls, inside the same canvas: they are there now.
    markReady(true)
    return () => {
      walk.invalidateRef.current = null
    }
  }, [walk.invalidateRef, invalidate, markReady])

  // Looking around by dragging turns the controls around a point 10 mm ahead, which would move the
  // eye: while walking it is put back where it stood, and the head turns around it instead.
  const { isWalking } = walk
  const lookedRef = useRef(walk.onLooked)
  useEffect(() => {
    lookedRef.current = walk.onLooked
  })
  useEffect(() => {
    const controls = controlsRef.current
    if (!controls || !isWalking) return
    let eye: Vector3 | null = null
    const onStart = () => {
      eye = controls.object.position.clone()
    }
    const onChange = () => {
      if (!eye || controls.object.position.equals(eye)) return
      const look = controls.target.clone().sub(controls.object.position)
      controls.object.position.copy(eye)
      controls.target.copy(eye).add(look.setLength(LOOK_AHEAD))
    }
    const onEnd = () => {
      eye = null
      lookedRef.current()
    }
    controls.addEventListener('start', onStart)
    controls.addEventListener('change', onChange)
    controls.addEventListener('end', onEnd)
    return () => {
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('change', onChange)
      controls.removeEventListener('end', onEnd)
    }
  }, [controlsRef, isWalking])

  // The field of view follows the mode: at once under reduced motion, else over the glide.
  useFrame((state, delta) => {
    const target = fovTarget(walk.mode)
    if (camera.fov === target) return
    camera.fov = walk.wantsMotion()
      ? fovStep(camera.fov, target, Math.min(delta, MAX_FOV_FRAME))
      : target
    camera.updateProjectionMatrix()
    state.gl.domElement.dataset.fov = String(Math.round(camera.fov))
    state.invalidate()
  })

  useFrame((_, delta) => {
    const controls = controlsRef.current
    const keys = walk.heldKeys.current
    if (!controls || keys.size === 0 || !walk.isWalking) return
    const {
      view: next,
      done,
      finished,
    } = walkFrame({
      view: {
        target: controls.target.clone(),
        position: controls.object.position.clone(),
      },
      world: walk.world,
      held: keys,
      done: walk.pressDone.current,
      early: walk.early.current,
      ages: agesOf(walk.pressedAt.current),
      delta,
    })
    walk.pressDone.current = done
    controls.target.copy(next.target)
    controls.object.position.copy(next.position)
    controls.update()
    walk.onMoved(next)
    for (const key of finished) walk.letGo(key)
    invalidate()
  })
  return null
}

/** Seconds since each held key went down. */
function agesOf(pressedAt: ReadonlyMap<WalkKey, number>): Map<WalkKey, number> {
  const now = performance.now()
  return new Map([...pressedAt].map(([key, at]) => [key, (now - at) / 1000]))
}
