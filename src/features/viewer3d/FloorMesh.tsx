import { useEffect, useMemo } from 'react'
import { ShapeGeometry } from 'three'
import { layFlat, toShape } from './geometry'
import type { Point } from '#/domain'

/** The floor of a room: its outline, flat on the ground. */
export function FloorMesh(props: {
  footprint: ReadonlyArray<Point>
  color: string
}) {
  const geometry = useMemo(
    // A hair above the ground, so the two do not flicker through each other.
    () => layFlat(new ShapeGeometry(toShape(props.footprint)), 0.002),
    [props.footprint],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={props.color} roughness={1} />
    </mesh>
  )
}
