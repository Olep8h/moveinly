import type { Placed } from '../script/timeline'
import type { Locale } from '../text/messages'

/** What every scene component gets: its place in the variant and the language. */
export interface SceneProps {
  placed: Placed
  locale: Locale
}
