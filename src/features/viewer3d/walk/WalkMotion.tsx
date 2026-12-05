import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Vector3 } from 'three'
import { LOOK_AHEAD } from './walkCamera'
import { stepView } from './walkMoves'
import type { Walk } from './useWalk'
import type { OrbitControls } from '@react-three/drei'
import type { ComponentRef, RefObject } from 'react'

type Controls = ComponentRef<typeof OrbitControls>

/** A frame longer than this (a tab in the background) moves no farther than this, seconds. */
const MAX_FRAME = 0.1

/**
 * Inside the 3D canvas: while walking keys are held, each frame walks and turns the camera by the
 * time it took (sliding along walls and furniture), and asks for the next frame.
 */
export function WalkMotion(props: {
  walk: Walk
  controlsRef: RefObject<Controls | null>
}) {
  const { walk, controlsRef } = props
  const invalidate = useThree((state) => state.invalidate)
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

  useFrame((_, delta) => {
    const controls = controlsRef.current
    const keys = walk.heldKeys.current
    if (!controls || keys.size === 0 || !walk.isWalking) return
    const next = stepView(
      {
        target: controls.target.clone(),
        position: controls.object.position.clone(),
      },
      walk.world,
      keys,
      Math.min(delta, MAX_FRAME),
    )
    controls.target.copy(next.target)
    controls.object.position.copy(next.position)
    controls.update()
    walk.onMoved(next)
    invalidate()
  })
  return null
}
