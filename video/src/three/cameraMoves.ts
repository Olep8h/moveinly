// Where the 3D camera stands at each moment: from the plan's own view seen straight down (the
// app's `topView`), it swings (`cameraAt`) into a doll's-house view sized for a tall frame, then
// slowly circles the flat.
import { Spherical, Vector3 } from 'three'
import { cameraAt, topView } from '#/features/viewer3d/cameraPath'
import { MM } from '#/features/viewer3d/geometry'
import type { CameraView } from '#/features/viewer3d/cameraPath'
import type { Viewport } from '#/domain'

export interface Frame3D {
  width: number
  height: number
  fov: number
}

/** The box of the flat on the plan, millimetres. */
export interface PlanBox {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/** How far from straight down the doll's-house view looks, and how far round from the front. */
const POLAR = (42 * Math.PI) / 180
const AZIMUTH = (-14 * Math.PI) / 180
/** Room around the flat in the frame's width. */
const MARGIN = 1.12

/** The doll's-house view: from the front (the plan's bottom) and above, the whole flat across the frame. */
export function dollsHouse(box: PlanBox, frame: Frame3D, turn = 0): CameraView {
  const target = new Vector3(
    ((box.minX + box.maxX) / 2) * MM,
    0,
    ((box.minY + box.maxY) / 2) * MM,
  )
  const halfWidth =
    (Math.hypot(box.maxX - box.minX, (box.maxY - box.minY) * 0.35) / 2) * MM
  const verticalHalf = ((frame.fov / 2) * Math.PI) / 180
  const horizontalHalf = Math.atan(
    Math.tan(verticalHalf) * (frame.width / frame.height),
  )
  const radius = (halfWidth * MARGIN) / Math.tan(horizontalHalf)
  const offset = new Vector3().setFromSpherical(
    new Spherical(radius, POLAR, AZIMUTH + turn),
  )
  return { target, position: target.clone().add(offset) }
}

/**
 * The camera at `swing` (0 to 1, eased) of the way from the plan's view to the doll's house, the
 * doll's house turned `turn` radians round the flat.
 */
export function cameraOnTheWay(
  viewport: Viewport,
  box: PlanBox,
  frame: Frame3D,
  swing: number,
  turn: number,
): CameraView {
  const from = topView(viewport, frame, frame.fov)
  return cameraAt(from, dollsHouse(box, frame, turn), swing)
}
