import { PlanDrawScene } from './scenes/PlanDrawScene'
import type { SceneProps } from './scenes/types'

/** The component of each kind of scene. */
export function SceneSwitch(props: SceneProps) {
  switch (props.placed.scene.kind) {
    case 'planDraw':
      return <PlanDrawScene {...props} />
    default:
      return <PlanDrawScene {...props} />
  }
}
