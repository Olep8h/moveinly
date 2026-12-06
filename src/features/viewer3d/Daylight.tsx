import { DaylightMesh } from './DaylightMesh'
import type { DaylightPatch } from '#/domain'

/**
 * Daylight from the windows as a brighter floor in front of each (the walk, slice 2): brightest at
 * the window, fading to nothing where the patch ends.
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
