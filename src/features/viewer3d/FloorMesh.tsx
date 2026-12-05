import { useEffect, useMemo } from 'react'
import { ShapeGeometry } from 'three'
import { MM, layFlat, toShape } from './geometry'
import type { ThreeEvent } from '@react-three/fiber'
import type { Point } from '#/domain'

/** A pointer that moved more than this between down and up was dragging, not clicking (pixels). */
const CLICK_SLOP = 5

/** The floor of a room: its outline, flat on the ground. `onFloorClick` gets the plan point clicked or tapped. */
export function FloorMesh(props: {
  footprint: ReadonlyArray<Point>
  color: string
  onFloorClick?: (point: Point) => void
}) {
  const geometry = useMemo(
    // A hair above the ground, so the two do not flicker through each other.
    () => layFlat(new ShapeGeometry(toShape(props.footprint)), 0.002),
    [props.footprint],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh
      geometry={geometry}
      onClick={
        props.onFloorClick &&
        ((event: ThreeEvent<MouseEvent>) => {
          if (event.delta > CLICK_SLOP) return
          event.stopPropagation()
          props.onFloorClick?.({ x: event.point.x / MM, y: event.point.z / MM })
        })
      }
    >
      <meshStandardMaterial color={props.color} roughness={1} />
    </mesh>
  )
}
