import { Caption } from '../components/Caption'
import { message } from '../text/messages'
import type { SceneProps } from './types'

/** The scene's caption from the script, if it has one. */
export function SceneCaption(props: SceneProps) {
  const { scene, captionStays, captionGoesOn } = props.placed
  if (!scene.texts.caption) return null
  return (
    <Caption
      text={message(props.locale, scene.texts.caption)}
      durationInFrames={scene.durationInFrames}
      stays={captionStays}
      goesOn={captionGoesOn}
    />
  )
}
