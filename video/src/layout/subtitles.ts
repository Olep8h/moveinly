// Where the subtitles stand: in the caption's place (the films with a voice show no captions), or,
// on the two title cards, whose middle is taken, under what they show.
import { CAPTION, SAFE } from './frame'
import type { SceneKind } from '../script/scenes'
import type { Box } from './frame'

/** The subtitles' type: two lines of it are `PAGE_LETTERS` letters at most. */
export const SUBTITLE_TYPE = { size: 72, lineHeight: 1.16 } as const

const HEIGHT = Math.ceil(SUBTITLE_TYPE.size * SUBTITLE_TYPE.lineHeight * 2)

const UNDER_HOOK: Box = { ...SAFE, y: 1060, height: HEIGHT }
const UNDER_LOGO: Box = { ...SAFE, y: 1060, height: HEIGHT }

export function subtitleBox(kind: SceneKind): Box & { centred: boolean } {
  if (kind === 'hook') return { ...UNDER_HOOK, centred: false }
  if (kind === 'endCard') return { ...UNDER_LOGO, centred: true }
  return { ...CAPTION, height: HEIGHT, centred: false }
}
