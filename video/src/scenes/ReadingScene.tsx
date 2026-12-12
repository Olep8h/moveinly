import { useCurrentFrame } from 'remotion'
import { ReadingCard } from '../components/ReadingCard'
import { EASE, msAt, progress, speedFor } from '../motion/time'
import { FLAT } from '../plan/flat'
import { countedTo } from '../text/format'
import { SceneCaption } from './SceneCaption'
import type { SceneProps } from './types'

const NOMINAL_FRAMES = 75
const T = { enter: 0, rooms: 450, openings: 1050, checking: 1700 } as const

/** The plan is read: the app's own progress, the rooms and the doors and windows counted as found. */
export function ReadingScene(props: SceneProps) {
  const ms = msAt(
    useCurrentFrame(),
    speedFor(NOMINAL_FRAMES, props.placed.scene.durationInFrames),
  )
  const enter = progress(ms, T.enter, 320, EASE.enter)
  const count = (start: number) => progress(ms, start, 550, EASE.move)
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 64,
          top: 500,
          opacity: enter,
          translate: `0 ${(1 - enter) * 60}px`,
        }}
      >
        <ReadingCard
          locale={props.locale}
          sweep={(ms % 1100) / 1100}
          rooms={countedTo(FLAT.rooms.length, count(T.rooms))}
          openings={countedTo(FLAT.openings.length, count(T.openings))}
          lines={[
            progress(ms, T.rooms, 250, EASE.enter),
            progress(ms, T.openings, 250, EASE.enter),
            progress(ms, T.checking, 250, EASE.enter),
          ]}
        />
      </div>
      <SceneCaption {...props} />
    </>
  )
}
