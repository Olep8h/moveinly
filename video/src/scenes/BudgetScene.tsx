import { useCurrentFrame } from 'remotion'
import { mmToPx } from '#/domain'
import { BudgetPanel } from '../components/BudgetPanel'
import { PlanView } from '../components/PlanView'
import { ProductTag } from '../components/ProductTag'
import {
  EASE,
  msAt,
  progress,
  speedFor,
  springFrom,
  SPRING,
} from '../motion/time'
import { DRAWING, FLAT, itemsOf, VIEWS } from '../plan/flat'
import { drawnState } from '../plan/planState'
import { SOFA_ID } from '../plan/twoKk'
import { LIVING_LIST, PRODUCT } from '../product/content'
import { formatCrowns } from '../text/format'
import { message } from '../text/messages'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 66
const PANEL = { x: 64, y: 990 }
const T = { enter: 0, rows: 200, rowEach: 80, fill: 400 } as const
const EXIT_MS = 260

/** The living room's budget rises over the plan: the list, the sum counting up, the bar filling. */
export function BudgetScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const { scene } = props.placed
  const speed = speedFor(NOMINAL_FRAMES, scene.durationInFrames)
  const ms = msAt(frame, speed)
  const endMs = msAt(scene.durationInFrames, speed)
  const viewport = VIEWS[scene.view ?? 'living']
  const state = drawnState(DRAWING, itemsOf(scene.furnishing ?? 'full'))
  const sofa = FLAT.items.find((item) => item.id === SOFA_ID)
  const at = sofa ? mmToPx(sofa, viewport) : { x: 0, y: 0 }
  const enter = progress(ms, T.enter, 320, EASE.enter)
  const leave = progress(ms, endMs - EXIT_MS, EXIT_MS, EASE.move)
  return (
    <>
      <PlanView
        drawing={DRAWING}
        viewport={viewport}
        state={{ ...state, marks: { [SOFA_ID]: 'ok' } }}
        locale={props.locale}
      />
      <ProductTag
        text={`${message(props.locale, 'product_name')} · ${formatCrowns(PRODUCT.price, props.locale)}`}
        x={at.x}
        y={at.y}
        landed={1}
      />
      <div
        style={{
          position: 'absolute',
          left: PANEL.x,
          top: PANEL.y,
          opacity: enter * (1 - leave),
          translate: `0 ${(1 - enter) * 80 + leave * 120}px`,
        }}
      >
        <BudgetPanel
          locale={props.locale}
          rows={LIVING_LIST.map((_, index) =>
            progress(ms, T.rows + index * T.rowEach, 260, EASE.enter),
          )}
          filled={
            springFrom(ms, T.fill, SPRING.settle) * progress(ms, T.fill, 1)
          }
        />
      </div>
      <SceneCaption {...props} />
    </>
  )
}
