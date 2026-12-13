import { AbsoluteFill, useCurrentFrame } from 'remotion'
import { SubtitleGround } from './components/SubtitleGround'
import { Subtitles } from './components/Subtitles'
import { scenePages } from './voice/subtitles'
import type { Scene } from './script/scenes'
import type { Cue } from './voice/schedule'

/** A scene's subtitles, painted whole every frame, as the scenes are (`SceneSwitch` says why). */
export function VoicedSubtitles(props: { scene: Scene; cues: Cue[] }) {
  const frame = useCurrentFrame()
  return (
    <AbsoluteFill key={frame}>
      {props.scene.kind === 'threeD' && <SubtitleGround />}
      <Subtitles
        pages={scenePages(props.cues)}
        kind={props.scene.kind}
        durationInFrames={props.scene.durationInFrames}
      />
    </AbsoluteFill>
  )
}
