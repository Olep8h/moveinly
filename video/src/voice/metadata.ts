// How long a film with a voice is: read from its sound when the composition is asked for.
import { staticFile } from 'remotion'
import { FPS } from '../motion/time'
import { soundPaths, VO_FILMS } from './films'
import { lengthOf, scheduleOf } from './schedule'
import { voiceSchema } from './voiceFile'
import type { CalculateMetadataFunction } from 'remotion'
import type { VoFilmId, VoiceKind } from './films'
import type { VoiceFile } from './voiceFile'

export type VoVideoProps = {
  film: VoFilmId
  voice: VoiceKind
  /** Filled in here; null when the film has no sound yet. */
  sound: VoiceFile | null
}

/** Seconds the "no voice yet" card has in the Studio. */
const NO_VOICE_SECONDS = 3

async function fetchVoice(path: string): Promise<VoiceFile | null> {
  const answer = await fetch(staticFile(path))
  // The Studio answers a missing file with a page of its own.
  const isJson = answer.headers.get('content-type')?.includes('json') ?? false
  if (!answer.ok || !isJson) return null
  return voiceSchema.parse(await answer.json())
}

/**
 * A missing sound is not an error here: listing the compositions asks every one for its length, and
 * the films without a voice must not fail for it. `NoVoice` says what is missing.
 */
export const voMetadata: CalculateMetadataFunction<VoVideoProps> = async ({
  props,
}) => {
  const sound = await fetchVoice(soundPaths(props.film, props.voice).voice)
  return {
    durationInFrames: sound
      ? lengthOf(scheduleOf(VO_FILMS[props.film].variant, sound.lines))
      : NO_VOICE_SECONDS * FPS,
    props: { ...props, sound },
  }
}
