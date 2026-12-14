import { useCurrentFrame } from 'remotion'
import { mmToPx } from '#/domain'
import { PlanView } from '../components/PlanView'
import { ProductDialog } from '../components/ProductDialog'
import { ProductTag } from '../components/ProductTag'
import { beatIn, onBeat } from '../music/beat'
import {
  EASE,
  mix,
  msAt,
  progress,
  speedFor,
  springFrom,
  SPRING,
} from '../motion/time'
import { DRAWING, FLAT, itemsOf, VIEWS } from '../plan/flat'
import { drawnState } from '../plan/planState'
import { SOFA_ID } from '../plan/twoKk'
import { PRODUCT } from '../product/content'
import { formatCrowns } from '../text/format'
import { message } from '../text/messages'
import { SceneCaption } from './SceneCaption'
import type { PlanState } from '../plan/planState'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 90
const DIALOG = { x: 64, y: 880 }
const T = {
  enter: 0,
  type: 330,
  press: 1150,
  fill: 1350,
  fly: 1950,
  land: 2400,
} as const
/** How far the flight onto the sofa may move for the beat: the form is read by then, and the price still has its time. */
const LAND_ROOM = { earlier: 150, later: 250 }
const TYPE_EACH = 20

/** A shop link becomes a product: typed, read from the page, and put on the sofa with its price. */
export function ProductLinkScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const { scene } = props.placed
  const speed = speedFor(NOMINAL_FRAMES, scene.durationInFrames)
  const ms = msAt(frame, speed)
  // The price lands on the beat, its flight moved as a whole.
  const landAt = onBeat(
    T.land,
    LAND_ROOM,
    beatIn(props.bpm, props.placed.from, speed),
  )
  const flyAt = landAt - (T.land - T.fly)
  const viewport = VIEWS[scene.view ?? 'living']
  const state = drawnState(DRAWING, itemsOf(scene.furnishing ?? 'full'))
  const landed = springFrom(ms, landAt, SPRING.land)
  const marks: PlanState['marks'] = ms >= landAt ? { [SOFA_ID]: 'ok' } : {}

  const url = message(props.locale, 'product_url')
  const typed = Math.max(
    0,
    Math.min(url.length, Math.floor((ms - T.type) / TYPE_EACH)),
  )
  const press = progress(ms, T.press, 90) - progress(ms, T.press + 90, 120)
  const enter = progress(ms, T.enter, 320, EASE.enter)
  const leave = progress(ms, flyAt, 260, EASE.move)

  const sofa = FLAT.items.find((item) => item.id === SOFA_ID)
  const target = sofa ? mmToPx(sofa, viewport) : { x: 540, y: 900 }
  // The product's name and price leave the dialog's product row and fly onto the sofa.
  const from = { x: DIALOG.x + 420, y: DIALOG.y + 450 }
  const flight = progress(ms, flyAt, landAt - flyAt, EASE.move)
  const tagText = `${message(props.locale, 'product_name')} · ${formatCrowns(PRODUCT.price, props.locale)}`
  const flying = ms >= flyAt && ms < landAt

  return (
    <>
      <PlanView
        drawing={DRAWING}
        viewport={viewport}
        state={{ ...state, marks }}
        locale={props.locale}
      />
      {leave < 1 && (
        <div
          style={{
            position: 'absolute',
            left: DIALOG.x,
            top: DIALOG.y,
            opacity: enter * (1 - leave),
            translate: `0 ${(1 - enter) * 80 + leave * 40}px`,
            scale: String(1 - 0.04 * leave),
          }}
        >
          <ProductDialog
            locale={props.locale}
            typed={typed}
            press={press}
            filled={progress(ms, T.fill, 450, EASE.enter)}
            cursorOn={ms < T.press && Math.floor(ms / 400) % 2 === 0}
          />
        </div>
      )}
      {flying && (
        <ProductTag
          text={tagText}
          x={mix(from.x, target.x, flight)}
          y={mix(from.y, target.y, flight) - Math.sin(flight * Math.PI) * 120}
          landed={1}
        />
      )}
      {ms >= landAt && (
        <ProductTag
          text={tagText}
          x={target.x}
          y={target.y}
          landed={0.8 + 0.2 * landed}
        />
      )}
      <SceneCaption {...props} />
    </>
  )
}
