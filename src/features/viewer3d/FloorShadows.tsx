import { useEffect, useMemo } from 'react'
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from 'three'
import { MM } from './geometry'
import type { ItemShadow, Point } from '#/domain'

/** A warm dark brown, so a shadow on a warm floor does not look grey. */
const SHADOW = [0.24, 0.2, 0.15] as const
/** Over the floor and a rug (10 mm in the catalogue), under the daylight, metres. */
const LIFT = 0.012

/**
 * The shadows under furniture (`itemShadows`) as one mesh: darkest under a piece, fading out over its
 * soft edge. Nothing is rendered for them per frame beyond that one draw.
 */
export function FloorShadows(props: { shadows: ReadonlyArray<ItemShadow> }) {
  const geometry = useMemo(() => shadowGeometry(props.shadows), [props.shadows])
  useEffect(() => () => geometry.dispose(), [geometry])
  if (props.shadows.length === 0) return null
  return (
    <mesh geometry={geometry} renderOrder={1} raycast={() => null}>
      <meshBasicMaterial
        vertexColors
        transparent
        depthWrite={false}
        side={DoubleSide}
        toneMapped={false}
      />
    </mesh>
  )
}

function shadowGeometry(shadows: ReadonlyArray<ItemShadow>): BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const vertex = (point: Point, alpha: number) => {
    positions.push(point.x * MM, LIFT, point.y * MM)
    colors.push(...SHADOW, alpha)
  }
  for (const shadow of shadows) {
    const { outline, outer, strength } = shadow
    // Under the piece: as dark as it gets.
    const triangles = ShapeUtils.triangulateShape(
      outline.map((point) => new Vector2(point.x, point.y)),
      [],
    )
    for (const triangle of triangles)
      for (const index of triangle) vertex(outline[index], strength)
    // Around it: from that to nothing.
    outline.forEach((a, i) => {
      const j = (i + 1) % outline.length
      const b = outline[j]
      vertex(a, strength)
      vertex(b, strength)
      vertex(outer[j], 0)
      vertex(a, strength)
      vertex(outer[j], 0)
      vertex(outer[i], 0)
    })
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4))
  return geometry
}
