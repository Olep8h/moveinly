import { useCurrentFrame } from 'remotion'
import { PlanView } from '../components/PlanView'
import { SizeTag } from '../components/SizeTag'
import { beatIn, cascadeOnBeat } from '../music/beat'
import { msAt, speedFor, springFrom, SPRING } from '../motion/time'
import { DRAWING, itemsOf, VIEWS } from '../plan/flat'
import { drawnState } from '../plan/planState'
import { SIZED_ITEMS, sizeTags } from '../plan/sizeTags'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 90
const CASCADE = { firstMs: 200, eachMs: 70 }
/** A piece's size is written once it has landed. */
const TAG_AFTER_MS = 350

/** Furniture lands on the plan piece by piece (the `land` spring), and a few say their real size. */
export function FurnitureScene(props: SceneProps) {
  const frame = useCurrentFrame()
  const { scene } = props.placed
  const speed = speedFor(NOMINAL_FRAMES, scene.durationInFrames)
  const ms = msAt(frame, speed)
  const already = itemsOf(scene.furnishing ?? 'empty')
  const landing = itemsOf(scene.brings ?? 'full').filter(
    (id) => !already.includes(id),
  )
  const cascade = cascadeOnBeat(
    landing.length,
    CASCADE,
    beatIn(props.bpm, props.placed.from, speed),
  )
  const landsAt = (id: string) =>
    cascade.firstMs + landing.indexOf(id) * cascade.eachMs
  const state = drawnState(DRAWING, already)
  const items = {
    ...state.items,
    ...Object.fromEntries(
      landing
        .filter((id) => ms >= landsAt(id))
        .map((id) => [id, springFrom(ms, landsAt(id), SPRING.land)]),
    ),
  }
  const viewport = VIEWS[scene.view ?? 'whole']
  return (
    <>
      <PlanView
        drawing={DRAWING}
        viewport={viewport}
        state={{ ...state, items }}
        locale={props.locale}
      />
      {sizeTags(viewport, props.locale)
        .filter((tag) => landing.includes(tag.id))
        .map((tag) => (
          <SizeTag
            key={tag.id}
            text={tag.text}
            x={tag.x}
            y={tag.y}
            shown={springFrom(
              ms,
              landsAt(tag.id) +
                TAG_AFTER_MS +
                SIZED_ITEMS.indexOf(tag.id as never) * 120,
              SPRING.land,
            )}
          />
        ))}
      <SceneCaption {...props} />
    </>
  )
}
