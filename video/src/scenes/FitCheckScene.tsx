import { useCurrentFrame } from 'remotion'
import { doorBlockingItemIds, mmToPx } from '#/domain'
import { Pill } from '../components/Pill'
import { PlanView } from '../components/PlanView'
import { SizeTag } from '../components/SizeTag'
import { VerdictIcon } from '../components/VerdictIcon'
import { closedPath } from '../components/svg'
import { FRAME } from '../layout/frame'
import { viewBetween } from '../layout/views'
import { beatIn, onBeat, TOUCHDOWN_MS } from '../music/beat'
import { EASE, mix, msAt, progress, springFrom, SPRING } from '../motion/time'
import {
  drawingOf,
  FLAT,
  itemsOf,
  LIVING_DOOR_SWING,
  VIEWS,
} from '../plan/flat'
import { drawnState } from '../plan/planState'
import { BIG_SOFA_WIDTH, SOFA_ID, withSofaWidth } from '../plan/twoKk'
import { message } from '../text/messages'
import { COLORS } from '../theme'
import { SceneCaption } from './SceneCaption'
import type { PlanState } from '../plan/planState'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 75
const CAMERA_MS = 900
/** When each step happens in the nominal length; a longer scene leaves more time between them. */
const STEP = { land: 350, flag: 850, shrink: 1500 } as const
/** How far the sofa's landing may move for the beat, before the verdict on it: together over a half beat from 79 BPM up. */
const LAND_ROOM = { earlier: 180, later: 200 }

/**
 * "Does it fit?": a 300 cm sofa lands by the hall door, the app's own rule (`doorBlockingItemIds`)
 * finds it in the door's swing, and it is marked red with "Blocks the door". It shrinks to a 220 cm
 * model, and the mark turns to "Fits" the moment the rule says it no longer blocks.
 */
export function FitCheckScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const { scene } = props.placed
  const ms = msAt(frame)
  const stretch = Math.max(1, scene.durationInFrames / NOMINAL_FRAMES)
  const at = (step: keyof typeof STEP) => STEP[step] * stretch
  const landAt =
    onBeat(
      at('land') + TOUCHDOWN_MS,
      LAND_ROOM,
      beatIn(props.bpm, props.placed.from),
    ) - TOUCHDOWN_MS

  const smallWidth =
    FLAT.items.find((item) => item.id === SOFA_ID)?.width ?? BIG_SOFA_WIDTH
  const shrink = springFrom(ms, at('shrink'), SPRING.settle)
  const width = Math.round(mix(BIG_SOFA_WIDTH, smallWidth, Math.max(0, shrink)))
  const plan = withSofaWidth(FLAT, width)
  const drawing = drawingOf(plan)
  const blocks = doorBlockingItemIds(plan).has(SOFA_ID)
  const flagged = ms >= at('flag')
  const landed = springFrom(ms, landAt, SPRING.land)

  const furnished = itemsOf(scene.furnishing ?? 'empty').filter(
    (id) => id !== SOFA_ID,
  )
  const state = drawnState(drawing, furnished)
  const items =
    ms >= landAt ? { ...state.items, [SOFA_ID]: landed } : state.items
  const marks: PlanState['marks'] = flagged
    ? { [SOFA_ID]: blocks ? ('clash' as const) : ('ok' as const) }
    : {}

  const viewport = viewBetween(
    VIEWS[scene.view ?? 'whole'],
    VIEWS.living,
    progress(ms, 0, CAMERA_MS, EASE.move),
    { x: 0, y: 0, ...FRAME },
  )
  const sofa = plan.items.find((item) => item.id === SOFA_ID)
  const middle = sofa ? mmToPx(sofa, viewport) : { x: 0, y: 0 }
  // The verdict stands over the sofa's top end, which stays put while the sofa changes length.
  const top = sofa
    ? mmToPx({ x: sofa.x, y: sofa.y - sofa.width / 2 }, viewport)
    : middle
  const flagShown = progress(ms, at('flag'), 200)
  // The verdict pops in when flagged, and again when it changes.
  const turnedAt = blocks ? at('flag') : at('shrink') + 120
  const pop = springFrom(ms, Math.max(at('flag'), turnedAt), SPRING.land)

  return (
    <>
      <PlanView
        drawing={drawing}
        viewport={viewport}
        state={{ ...state, items, marks }}
        locale={props.locale}
      >
        {flagged && blocks && (
          <path
            d={closedPath(LIVING_DOOR_SWING)}
            fill={COLORS.clashFill}
            stroke={COLORS.clash}
            strokeWidth={2 / viewport.scale}
            opacity={flagShown}
          />
        )}
      </PlanView>
      {ms >= landAt && (
        <SizeTag
          text={message(props.locale, 'fit_sofa', {
            size: Math.round(width / 10),
          })}
          x={middle.x}
          y={middle.y}
          shown={landed}
        />
      )}
      {flagged && (
        <Pill
          tone={blocks ? 'clash' : 'ok'}
          style={{
            position: 'absolute',
            left: top.x - 20,
            top: top.y - 24,
            translate: '-50% -100%',
            scale: String(0.9 + 0.1 * pop),
            opacity: Math.min(1, pop * 2),
          }}
        >
          <VerdictIcon fits={!blocks} />
          {message(props.locale, blocks ? 'fit_blocks_door' : 'fit_fits')}
        </Pill>
      )}
      <SceneCaption {...props} />
    </>
  )
}
