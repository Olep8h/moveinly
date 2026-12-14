import { Series } from 'remotion'
import { BackgroundMusic } from './BackgroundMusic'
import { SceneSwitch } from './SceneSwitch'
import { Ground } from './components/Ground'
import { timelineOf } from './script/timeline'
import type { Music } from './music/music'
import type { VariantId } from './script/scenes'
import type { Locale } from './text/messages'

export type VideoProps = {
  variant: VariantId
  locale: Locale
  /** None by default: the films are published silent, the music is added in the app they go to. */
  music?: Music
}

/** A variant: its scenes one after another (`src/script/scenes.ts`), and its music if it has any. */
export function Video(props: VideoProps) {
  return (
    <Ground>
      <Series>
        {timelineOf(props.variant).map((placed) => (
          <Series.Sequence
            key={placed.scene.id}
            durationInFrames={placed.scene.durationInFrames}
            name={placed.scene.id}
          >
            <SceneSwitch
              placed={placed}
              locale={props.locale}
              bpm={props.music?.bpm}
            />
          </Series.Sequence>
        ))}
      </Series>
      {props.music && <BackgroundMusic music={props.music} />}
    </Ground>
  )
}
