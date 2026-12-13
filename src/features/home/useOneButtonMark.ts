import { useLayoutEffect } from 'react'
import { ONE_BUTTON_MARK, noteContinueStep } from './oneButtonMark'
import type { GettingStartedStep } from '#/features/projects/gettingStarted'

/** Keeps the page's "one button" mark in step with the signed-in person's next step. */
export function useOneButtonMark(step: GettingStartedStep | null | undefined) {
  useLayoutEffect(() => {
    let storage: Storage | null = null
    try {
      storage = window.localStorage
    } catch {
      // Blocked: the mark holds for this page only.
    }
    noteContinueStep(step, { root: document.documentElement, storage })
  }, [step])
  // Signed out, or the page left: whoever comes next starts with room for two.
  useLayoutEffect(
    () => () => document.documentElement.removeAttribute(ONE_BUTTON_MARK),
    [],
  )
}
