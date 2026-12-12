import { BrochureScene } from './scenes/BrochureScene'
import { BudgetScene } from './scenes/BudgetScene'
import { DraftScene } from './scenes/DraftScene'
import { EndCardScene } from './scenes/EndCardScene'
import { FitCheckScene } from './scenes/FitCheckScene'
import { FurnitureScene } from './scenes/FurnitureScene'
import { HookScene } from './scenes/HookScene'
import { PlanDrawScene } from './scenes/PlanDrawScene'
import { ProductLinkScene } from './scenes/ProductLinkScene'
import { ReadingScene } from './scenes/ReadingScene'
import { ThreeDScene } from './scenes/ThreeDScene'
import type { SceneKind } from './script/scenes'
import type { SceneProps } from './scenes/types'
import type { ComponentType } from 'react'

/** The component of each kind of scene (`src/script/scenes.ts`). */
const SCENE_COMPONENTS: Record<SceneKind, ComponentType<SceneProps>> = {
  hook: HookScene,
  planDraw: PlanDrawScene,
  furniture: FurnitureScene,
  fitCheck: FitCheckScene,
  productLink: ProductLinkScene,
  budget: BudgetScene,
  threeD: ThreeDScene,
  endCard: EndCardScene,
  brochure: BrochureScene,
  reading: ReadingScene,
  draft: DraftScene,
}

export function SceneSwitch(props: SceneProps) {
  const Scene = SCENE_COMPONENTS[props.placed.scene.kind]
  return <Scene {...props} />
}
