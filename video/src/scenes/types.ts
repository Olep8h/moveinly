import type { Placed } from '../script/timeline'
import type { Locale } from '../text/messages'

/** What every scene component gets: its place in the variant, the language and the beat. */
export interface SceneProps {
  placed: Placed
  locale: Locale
  /** The music's beats a minute: some accents then fall on the beat (`src/music/beat.ts`). */
  bpm?: number
}
