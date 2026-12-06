import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  Color,
  Float32BufferAttribute,
  ShapeGeometry,
} from 'three'
import { MM, layFlat, toShape } from './geometry'
import type { DaylightPatch } from '#/domain'

/** The colour daylight adds to the floor at its brightest (a window to the floor, by the glass). */
const DAYLIGHT = new Color('#fff3dc').multiplyScalar(0.32)

/**
 * Daylight from the windows as a brighter floor in front of each (the walk, slice 2): drawn over the
 * floor and added to it, brightest at the window, fading to nothing where the patch ends.
 */
export function Daylight(props: { patches: ReadonlyArray<DaylightPatch> }) {
  return (
    <>
      {props.patches.map((patch, index) => (
        <DaylightMesh key={index} patch={patch} />
      ))}
    </>
  )
}

function DaylightMesh(props: { patch: DaylightPatch }) {
  const { patch } = props
  const geometry = useMemo(() => {
    const shape = layFlat(new ShapeGeometry(toShape(patch.footprint)), 0.013)
    const position = shape.getAttribute('position')
    const { a, b } = patch.from
    const along = { x: b.x - a.x, y: b.y - a.y }
    const size = Math.hypot(along.x, along.y) || 1
    const away = (x: number, y: number) =>
      Math.abs((along.x * (y - a.y) - along.y * (x - a.x)) / size)
    const distances = Array.from({ length: position.count }, (_, i) =>
      away(position.getX(i) / MM, position.getZ(i) / MM),
    )
    const reach = Math.max(...distances, 1)
    const colors = distances.flatMap((distance) => {
      const light = patch.strength * (1 - distance / reach) ** 1.5
      return [DAYLIGHT.r * light, DAYLIGHT.g * light, DAYLIGHT.b * light]
    })
    shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
    return shape
  }, [patch])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} renderOrder={1} raycast={() => null}>
      <meshBasicMaterial
        vertexColors
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}
