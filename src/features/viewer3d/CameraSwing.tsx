import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MOTION } from '#/lib/motion'
import { cameraAt, cubicBezier } from './cameraPath'
import type { CameraView } from './cameraPath'
import type { OrbitControls } from '@react-three/drei'
import type { ComponentRef, RefObject } from 'react'

type Controls = ComponentRef<typeof OrbitControls>

/** One move of the camera from a view to another. */
export interface Swing {
  from: CameraView
  to: CameraView
  /** How long it lasts; `--duration-camera` when not said (the walk's glides last by distance). */
  durationMs?: number
}

const DURATION_MS = MOTION.camera * 1000
const EASE = cubicBezier(MOTION.move)

/**
 * A2: moves the camera along `swing` in `--duration-camera`, the controls off meanwhile, then calls
 * `onEnd`. A click, a wheel or a key on the page ends it at once, where it was going.
 */
export function CameraSwing(props: {
  swing: Swing | null
  controlsRef: RefObject<Controls | null>
  onEnd: (swing: Swing) => void
}) {
  const { swing, controlsRef, onEnd } = props
  const invalidate = useThree((state) => state.invalidate)
  // When the swing under way started; per swing, so a skip of one never ends the next (a key that
  // cuts the way in short may start the way out, and a frame can come before this effect does).
  const run = useRef<{ swing: Swing; startedAt: number } | null>(null)

  useEffect(() => {
    if (!swing) return
    invalidate()
    const skip = () => {
      if (run.current?.swing === swing) run.current.startedAt = -Infinity
      invalidate()
    }
    const options = { capture: true, passive: true }
    window.addEventListener('pointerdown', skip, options)
    window.addEventListener('wheel', skip, options)
    window.addEventListener('keydown', skip, options)
    return () => {
      window.removeEventListener('pointerdown', skip, options)
      window.removeEventListener('wheel', skip, options)
      window.removeEventListener('keydown', skip, options)
    }
  }, [swing, invalidate])

  useFrame(() => {
    const controls = controlsRef.current
    if (!swing || !controls) return
    const now = performance.now()
    if (run.current?.swing !== swing) run.current = { swing, startedAt: now }
    const share = Math.min(
      1,
      (now - run.current.startedAt) / (swing.durationMs ?? DURATION_MS),
    )
    const view = cameraAt(swing.from, swing.to, EASE(share))
    controls.enabled = share >= 1
    controls.target.copy(view.target)
    controls.object.position.copy(view.position)
    controls.update()
    if (share >= 1) onEnd(swing)
    else invalidate()
  })
  return null
}
