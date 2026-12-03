import { FloorMesh } from './FloorMesh'
import { PrismMesh } from './PrismMesh'
import { cutAt } from './geometry'
import { SURFACES } from './surfaces'
import { viewerTheme } from './theme'
import type { PlanScene, Prism } from '#/domain'

/** Everything of the plan, as meshes. `wallLimit` is the height the building is cut at (millimetres). */
export function Model(props: { scene: PlanScene; wallLimit: number }) {
  const { scene } = props
  /** Walls, columns and panes as they are shown: whole, or cut low so the rooms can be looked into. */
  const building = (prisms: ReadonlyArray<Prism>) =>
    prisms.flatMap((prism) => cutAt(prism, props.wallLimit) ?? [])
  return (
    <>
      {scene.floors.map((floor, index) => (
        <FloorMesh
          key={index}
          footprint={floor.footprint}
          color={floor.isOutdoor ? viewerTheme.outdoorFloor : viewerTheme.floor}
        />
      ))}
      {building(scene.walls).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.wall}
          hasEdges
        />
      ))}
      {building(scene.columns).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.column}
          hasEdges
        />
      ))}
      {scene.railings.map((prism, index) => (
        <PrismMesh key={index} prism={prism} color={viewerTheme.railing} />
      ))}
      {building(scene.glass).map((prism, index) => (
        <PrismMesh
          key={index}
          prism={prism}
          color={viewerTheme.glass}
          opacity={0.35}
        />
      ))}
      {scene.items.map((solid, index) => (
        <PrismMesh
          key={index}
          prism={solid}
          color={solid.color}
          surface={SURFACES[solid.finish]}
          hasEdges
        />
      ))}
    </>
  )
}
