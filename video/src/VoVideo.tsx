import {
  AbsoluteFill,
  Html5Audio,
  Sequence,
  Series,
  staticFile,
} from 'remotion'
import { VoicedSubtitles } from './VoicedSubtitles'
import { SceneSwitch } from './SceneSwitch'
import { Ground } from './components/Ground'
import { NoVoice } from './components/NoVoice'
import { noVoiceMessage, VO_FILMS } from './voice/films'
import { scheduleOf } from './voice/schedule'
import type { VoVideoProps } from './voice/metadata'

/** A variant under its voice: the same scenes, as long as their lines, with subtitles word by word. */
export function VoVideo(props: VoVideoProps) {
  if (!props.sound)
    return (
      <Ground>
        <NoVoice message={noVoiceMessage(props.film, props.voice)} />
      </Ground>
    )
  const { variant } = VO_FILMS[props.film]
  return (
    <Ground>
      <Series>
        {scheduleOf(variant, props.sound.lines).map(({ placed, cues }) => (
          <Series.Sequence
            key={placed.scene.id}
            durationInFrames={placed.scene.durationInFrames}
            name={placed.scene.id}
          >
            <AbsoluteFill>
              <SceneSwitch placed={placed} locale="cs" />
            </AbsoluteFill>
            <VoicedSubtitles scene={placed.scene} cues={cues} />
            {cues.map((cue) => (
              <Sequence
                key={cue.line.id}
                from={cue.from}
                durationInFrames={cue.durationInFrames}
                name={cue.line.id}
                layout="none"
              >
                <Html5Audio src={staticFile(cue.line.file)} />
              </Sequence>
            ))}
          </Series.Sequence>
        ))}
      </Series>
    </Ground>
  )
}
