import { useEffect, useMemo } from 'react'
import { AdditiveBlending } from 'three'
import { daylightGeometry } from './daylightGeometry'
import type { DaylightPatch } from '#/domain'

/** One window's light on the floor, added to the floor's colour (`daylightGeometry`). */
export function DaylightMesh(props: { patch: DaylightPatch }) {
  const geometry = useMemo(() => daylightGeometry(props.patch), [props.patch])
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
