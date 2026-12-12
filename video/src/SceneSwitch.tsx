import { AbsoluteFill, useCurrentFrame } from 'remotion'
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

/** Scenes drawn by the page itself (all but the WebGL one). */
const isPageDrawn = (kind: SceneKind) => kind !== 'threeD'

export function SceneSwitch(props: SceneProps) {
  const frame = useCurrentFrame()
  const { kind } = props.placed.scene
  const Scene = SCENE_COMPONENTS[kind]
  // A new element tree every frame: Chrome then paints the whole frame afresh instead of only
  // what changed since the frame this tab drew before, which varies with how frames are shared
  // among tabs and changed edge pixels from one render to the next.
  return isPageDrawn(kind) ? (
    <AbsoluteFill key={frame}>
      <Scene {...props} />
    </AbsoluteFill>
  ) : (
    <Scene {...props} />
  )
}
