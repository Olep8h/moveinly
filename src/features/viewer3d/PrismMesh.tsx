import { useEffect, useMemo } from 'react'
import { Edges } from '@react-three/drei'
import { ExtrudeGeometry } from 'three'
import { MM, layFlat, toShape } from './geometry'
import { SURFACES } from './surfaces'
import { viewerTheme } from './theme'
import type { Surface } from './surfaces'
import type { Prism } from '#/domain'

/** A solid from the plan: its footprint pulled up from one height to another. */
export function PrismMesh(props: {
  prism: Prism
  color: string
  opacity?: number
  hasEdges?: boolean
  /** How rough and metallic it is; matt paint when not given. */
  surface?: Surface
}) {
  const surface = props.surface ?? SURFACES.plain
  const { prism } = props
  const geometry = useMemo(
    () =>
      layFlat(
        new ExtrudeGeometry(toShape(prism.footprint), {
          depth: (prism.to - prism.from) * MM,
          bevelEnabled: false,
        }),
        prism.from * MM,
      ),
    [prism],
  )
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial
        color={props.color}
        transparent={props.opacity !== undefined}
        opacity={props.opacity ?? 1}
        roughness={surface.roughness}
        metalness={surface.metalness}
      />
      {props.hasEdges && (
        <Edges threshold={20} color={viewerTheme.edge} lineWidth={1} />
      )}
    </mesh>
  )
}
