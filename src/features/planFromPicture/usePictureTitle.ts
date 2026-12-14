import { useEffect } from 'react'
import { m } from '#/paraglide/messages'

/** Each of the four named steps' heading, which is also the tab's name while on it. */
const TITLES = {
  1: m.picture_entry_title,
  2: m.picture_prepare_title,
  3: m.picture_reading_title,
  4: m.picture_result_title,
} as const

/**
 * The tab is named after the step the page is on (the route's head names only the first); a page
 * left is named by the router.
 */
export function usePictureTitle(step: 1 | 2 | 3 | 4) {
  useEffect(() => {
    document.title = `${TITLES[step]()} · ${m.app_name()}`
  }, [step])
}
