import { useRef } from 'react'
import { Vector3 } from 'three'
import type { OrbitControls } from '@react-three/drei'
import type { ComponentRef, KeyboardEvent } from 'react'
import type { Framing } from './geometry'

/** One press of a turn button or an arrow key turns the model by this much, in radians. */
const TURN_STEP = Math.PI / 12
const ZOOM_STEP = 1.25

type Controls = ComponentRef<typeof OrbitControls>

/**
 * Moving the camera of the 3D view without the pointer: the buttons under the model and the
 * keys of the view do the same things. `frame` is where the camera starts (null: nothing to look at).
 */
export function useCameraControls(frame: Framing | null) {
  const controlsRef = useRef<Controls>(null)

  /** Moves the camera around what it looks at, keeping it where the controls allow. */
  const moveCamera = (
    change: (offset: Vector3, controls: Controls) => void,
  ) => {
    const controls = controlsRef.current
    if (!controls) return
    const offset = controls.object.position.clone().sub(controls.target)
    change(offset, controls)
    controls.object.position.copy(controls.target).add(offset)
    controls.update()
  }
  const turn = (angle: number) =>
    moveCamera((offset) => offset.applyAxisAngle(new Vector3(0, 1, 0), angle))
  const zoom = (factor: number) =>
    moveCamera((offset, controls) => {
      const distance = Math.min(
        controls.maxDistance,
        Math.max(controls.minDistance, offset.length() * factor),
      )
      offset.setLength(distance)
    })
  const reset = () => {
    const controls = controlsRef.current
    if (!controls || !frame) return
    controls.target.copy(frame.target)
    controls.object.position.copy(frame.position)
    controls.update()
  }

  return {
    controlsRef,
    turnLeft: () => turn(-TURN_STEP),
    turnRight: () => turn(TURN_STEP),
    zoomIn: () => zoom(1 / ZOOM_STEP),
    zoomOut: () => zoom(ZOOM_STEP),
    lookFromAbove: () =>
      moveCamera((offset) => offset.set(0, offset.length(), 0.001)),
    reset,
    /** The keys of the view while it has the focus: arrows turn, + and - zoom, 0 resets. */
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      switch (event.key) {
        case 'ArrowLeft':
          turn(-TURN_STEP)
          break
        case 'ArrowRight':
          turn(TURN_STEP)
          break
        case '+':
        case '=':
          zoom(1 / ZOOM_STEP)
          break
        case '-':
        case '_':
          zoom(ZOOM_STEP)
          break
        case '0':
          reset()
          break
        default:
          return
      }
      event.preventDefault()
    },
  }
}

export type CameraControls = ReturnType<typeof useCameraControls>
