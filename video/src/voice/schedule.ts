// A film under its voice: every scene is at least as long as it was made, and longer when its
// lines need it. The scenes stretch to the voice, never the voice to the scenes.
import { FPS } from '../motion/time'
import { VARIANTS } from '../script/scenes'
import { placeScenes, sceneById } from '../script/timeline'
import type { VariantId } from '../script/scenes'
import type { Placed } from '../script/timeline'
import type { VoiceLine } from './voiceFile'

/** Frames from a scene's cut to its first word, between two lines, and after the last word. */
export const LEAD_IN = 5
export const BETWEEN = 6
export const TAIL = 9
/** The end card stays a little longer, so the name is read. */
export const END_TAIL = 24

/** A line in its scene. */
export interface Cue {
  line: VoiceLine
  /** Frames from the scene's start. */
  from: number
  durationInFrames: number
}

export interface VoicedScene {
  placed: Placed
  cues: Cue[]
}

/** The scenes of a variant with their lengths and lines. */
export function scheduleOf(
  variant: VariantId,
  lines: VoiceLine[],
): VoicedScene[] {
  const ids: readonly string[] = VARIANTS[variant]
  const stray = lines.find((line) => !ids.includes(line.scene))
  if (stray) throw new Error(`${variant} has no scene "${stray.scene}"`)
  const cuesOf = ids.map((id) => {
    let from = LEAD_IN
    return lines
      .filter((line) => line.scene === id)
      .map((line): Cue => {
        const cue = {
          line,
          from,
          durationInFrames: Math.ceil(line.seconds * FPS),
        }
        from += cue.durationInFrames + BETWEEN
        return cue
      })
  })
  const scenes = ids.map((id, index) => {
    const scene = sceneById(id)
    const last = cuesOf[index].at(-1)
    const tail = index === ids.length - 1 ? END_TAIL : TAIL
    const spoken = last ? last.from + last.durationInFrames + tail : 0
    return {
      ...scene,
      durationInFrames: Math.max(scene.durationInFrames, spoken),
      // The subtitles stand where the caption stood and say the same, as the end card's claim
      // does: one text at a time. The hook's big lines and the address stay.
      texts: { ...scene.texts, caption: undefined, claim: undefined },
    }
  })
  return placeScenes(scenes).map((placed, index) => ({
    placed,
    cues: cuesOf[index],
  }))
}

export function lengthOf(schedule: VoicedScene[]): number {
  const last = schedule.at(-1)
  return last ? last.placed.from + last.placed.scene.durationInFrames : 0
}
