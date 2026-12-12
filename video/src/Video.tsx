import { Series } from 'remotion'
import { SceneSwitch } from './SceneSwitch'
import { Ground } from './components/Ground'
import { timelineOf } from './script/timeline'
import type { VariantId } from './script/scenes'
import type { Locale } from './text/messages'

/** A variant: its scenes one after another (`src/script/scenes.ts`). */
export function Video(props: { variant: VariantId; locale: Locale }) {
  return (
    <Ground>
      <Series>
        {timelineOf(props.variant).map((placed) => (
          <Series.Sequence
            key={placed.scene.id}
            durationInFrames={placed.scene.durationInFrames}
            name={placed.scene.id}
          >
            <SceneSwitch placed={placed} locale={props.locale} />
          </Series.Sequence>
        ))}
      </Series>
    </Ground>
  )
}
