import { useMemo } from 'react'
import { itemShadows, planScene } from '#/domain'
import { FloorShadows } from '#/features/viewer3d/FloorShadows'
import { Model } from '#/features/viewer3d/Model'
import type { PlanDocument } from '#/domain'

/** The app's walls cut low in the model view ("Low walls"), so the rooms can be looked into. */
const LOW_WALLS = 1000

/**
 * The flat in 3D with the app's own meshes (`Model`: `PrismMesh` for every solid of `planScene`)
 * and the soft shadows under the furniture, lit like the app's model view.
 */
export function FlatModel(props: { plan: PlanDocument }) {
  const scene = useMemo(() => planScene(props.plan), [props.plan])
  const shadows = useMemo(() => itemShadows(props.plan), [props.plan])
  return (
    <>
      <ambientLight intensity={2.4} />
      <directionalLight position={[6, 12, 8]} intensity={1.2} />
      <directionalLight position={[-8, 6, -6]} intensity={0.3} />
      <FloorShadows shadows={shadows} />
      <Model scene={scene} wallLimit={LOW_WALLS} />
    </>
  )
}
