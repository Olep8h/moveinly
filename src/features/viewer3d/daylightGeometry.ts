import { Color, Float32BufferAttribute, ShapeGeometry } from 'three'
import { MM, layFlat, toShape } from './geometry'
import type { DaylightPatch, Point } from '#/domain'

/** The colour daylight adds to the floor at its brightest (a window to the floor, by the glass). */
export const DAYLIGHT = new Color('#fff3dc').multiplyScalar(0.32)
/** Over the floor and a rug (10 mm in the catalogue), metres. */
const LIFT = 0.013

/** How far a point is from the window's line, plan mm. */
function fromWindow(patch: DaylightPatch, point: Point): number {
  const { a, b } = patch.from
  const size = Math.hypot(b.x - a.x, b.y - a.y) || 1
  return Math.abs(
    ((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)) / size,
  )
}

/**
 * The patch as flat geometry over the floor, with the colour it adds to the floor at each corner:
 * full at the window, none at the patch's far end (the colour runs straight between them).
 */
export function daylightGeometry(patch: DaylightPatch): ShapeGeometry {
  const shape = layFlat(new ShapeGeometry(toShape(patch.footprint)), LIFT)
  const position = shape.getAttribute('position')
  const away = Array.from({ length: position.count }, (_, i) =>
    fromWindow(patch, {
      x: position.getX(i) / MM,
      y: position.getZ(i) / MM,
    }),
  )
  const far = Math.max(...away, 1)
  const colors = away.flatMap((distance) => {
    const light = patch.strength * (1 - distance / far)
    return [DAYLIGHT.r * light, DAYLIGHT.g * light, DAYLIGHT.b * light]
  })
  shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return shape
}
