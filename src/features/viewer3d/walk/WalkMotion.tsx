import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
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
