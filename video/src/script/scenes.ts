// The script as data. A scene is a kind of picture (`kind`, one component each in `src/scenes/`),
// how long it lasts and which texts it shows (keys of `src/messages/<locale>.json`). A variant is
// a list of scene ids. Changing a text, a duration or the order is a change of one line here or in
// the messages, never in a component.
import type { MessageKey } from '../text/messages'

export type SceneKind =
  | 'hook'
  | 'planDraw'
  | 'furniture'
  | 'fitCheck'
  | 'productLink'
  | 'budget'
  | 'threeD'
  | 'endCard'
  | 'brochure'
  | 'reading'
  | 'draft'

/** Where a scene's texts go: the caption at the top, or a hook's two lines. */
export type TextSlot = 'caption' | 'line1' | 'line2' | 'claim' | 'url'

/** The plan's furniture when a scene starts: none, all but the sofa, or all of it. */
export type Furnishing = 'empty' | 'withoutSofa' | 'full'

/** Where the plan is on screen when a scene starts (`VIEWS` in `src/plan/flat.ts`). */
export type ViewName = 'whole' | 'living'

export interface Scene {
  id: string
  kind: SceneKind
  durationInFrames: number
  texts: Partial<Record<TextSlot, MessageKey>>
  /** What the plan holds when the scene starts (plan scenes only). */
  furnishing?: Furnishing
  /** The furniture this scene brings in (`furniture`): all but the sofa, or all. */
  brings?: Furnishing
  /** The view the scene starts in; the whole flat when not given. */
  view?: ViewName
}

export const SCENES: readonly Scene[] = [
  // A1 "Klíče za měsíc".
  {
    id: 'a1-hook',
    kind: 'hook',
    durationInFrames: 60,
    texts: { line1: 'a1_hook_1', line2: 'a1_hook_2' },
  },
  {
    id: 'plan-draw',
    kind: 'planDraw',
    durationInFrames: 120,
    texts: { caption: 'caption_plan' },
  },
  {
    id: 'furniture-but-sofa',
    kind: 'furniture',
    durationInFrames: 90,
    texts: { caption: 'caption_furniture' },
    furnishing: 'empty',
    brings: 'withoutSofa',
  },
  {
    id: 'fit-check',
    kind: 'fitCheck',
    durationInFrames: 75,
    texts: { caption: 'caption_fit' },
    furnishing: 'withoutSofa',
  },
  {
    id: 'product-link',
    view: 'living',
    kind: 'productLink',
    durationInFrames: 90,
    texts: { caption: 'caption_link' },
    furnishing: 'full',
  },
  {
    id: 'budget',
    view: 'living',
    kind: 'budget',
    durationInFrames: 66,
    texts: { caption: 'caption_budget' },
    furnishing: 'full',
  },
  {
    id: 'three-d',
    view: 'living',
    kind: 'threeD',
    durationInFrames: 90,
    texts: { caption: 'caption_3d' },
    furnishing: 'full',
  },
  {
    id: 'end-card',
    kind: 'endCard',
    durationInFrames: 69,
    texts: { claim: 'end_claim', url: 'end_url' },
  },
  // A2 "Vejde se?".
  {
    id: 'a2-hook',
    kind: 'hook',
    durationInFrames: 54,
    texts: { line1: 'a2_hook_1', line2: 'a2_hook_2' },
  },
  {
    id: 'plan-draw-quick',
    kind: 'planDraw',
    durationInFrames: 66,
    texts: { caption: 'caption_plan' },
  },
  {
    id: 'fit-check-slow',
    kind: 'fitCheck',
    durationInFrames: 135,
    texts: { caption: 'caption_fit' },
    furnishing: 'empty',
  },
  // A3 "Plán z fotky".
  {
    id: 'a3-hook',
    kind: 'hook',
    durationInFrames: 54,
    texts: { line1: 'a3_hook_1', line2: 'a3_hook_2' },
  },
  {
    id: 'brochure',
    kind: 'brochure',
    durationInFrames: 75,
    texts: { caption: 'caption_photo' },
  },
  {
    id: 'reading',
    kind: 'reading',
    durationInFrames: 75,
    texts: { caption: 'caption_ready' },
  },
  {
    id: 'draft',
    kind: 'draft',
    durationInFrames: 60,
    texts: { caption: 'caption_ready' },
  },
  {
    id: 'furniture-all',
    kind: 'furniture',
    durationInFrames: 66,
    texts: { caption: 'caption_furniture' },
    furnishing: 'empty',
    brings: 'full',
  },
  {
    id: 'three-d-short',
    kind: 'threeD',
    durationInFrames: 60,
    texts: { caption: 'caption_3d' },
    furnishing: 'full',
  },
]

export const VARIANTS = {
  A1: [
    'a1-hook',
    'plan-draw',
    'furniture-but-sofa',
    'fit-check',
    'product-link',
    'budget',
    'three-d',
    'end-card',
  ],
  A2: ['a2-hook', 'plan-draw-quick', 'fit-check-slow', 'end-card'],
  A3: [
    'a3-hook',
    'brochure',
    'reading',
    'draft',
    'furniture-all',
    'three-d-short',
    'end-card',
  ],
} as const satisfies Record<string, readonly string[]>

export type VariantId = keyof typeof VARIANTS
export const VARIANT_IDS = Object.keys(VARIANTS) as VariantId[]
