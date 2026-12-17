import type { Page } from '@playwright/test'

/** What a page reports of a visit without an account (`/api/events/guest`). */
export interface GuestVisit {
  locale: string
  steps: string[]
}

/** Tells a page that it is being left, so that it sends what it has noted; it stays open. */
export const leavePage = (page: Page) =>
  page.evaluate(() => {
    window.dispatchEvent(new PageTransitionEvent('pagehide'))
  })

/**
 * Waits until a page that came as a file is alive: a click before that is the browser's own, or
 * does nothing. React leaves its mark on the elements it has taken over.
 */
export const comesAlive = (page: Page) =>
  page.waitForFunction(() =>
    Object.keys(document.querySelector('main') ?? {}).some((key) =>
      key.startsWith('__reactProps'),
    ),
  )
