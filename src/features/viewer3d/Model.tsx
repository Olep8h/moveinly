import { useMemo } from 'react'
import { FloorMesh } from './FloorMesh'
import { PrismMesh } from './PrismMesh'
import { cutAt } from './geometry'
import { SURFACES } from './surfaces'
import { viewerTheme } from './theme'
import type { PlanScene, Point, Prism } from '#/domain'

/** How thick a ceiling is drawn (millimetres): it is only ever seen from below. */
const CEILING_THICKNESS = 20

/**
 * Everything of the plan, as meshes. `wallLimit` is the height the building is cut at (millimetres);
 * the ceilings are drawn only with `showCeilings` (while walking).
 */
export function Model(props: {
  scene: PlanScene
  wallLimit: number
  showCeilings?: boolean
  /** While walking: a click or tap on a floor, as a plan point. */
  onFloorClick?: (point: Point) => void
}) {
  const { scene } = props
  // Kept between renders: a new prism would build its geometry again.
  const ceilings = useMemo(
    () =>
      scene.ceilings.map((ceiling) => ({
        footprint: ceiling.footprint,
        from: ceiling.height,
        to: ceiling.height + CEILING_THICKNESS,
      })),
    [scene.ceilings],
  )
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
          onFloorClick={props.onFloorClick}
        />
      ))}
      {props.showCeilings &&
        ceilings.map((prism, index) => (
          <PrismMesh key={index} prism={prism} color={viewerTheme.ceiling} />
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
