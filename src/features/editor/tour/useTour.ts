import { useEffect, useRef } from 'react'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { PLAN_TARGET, TOUR_STEPS } from './tourSteps'

/** Marks the thing the step is about; `styles.css` draws the ring around it. */
const MARK = 'data-tour-current'

/** The thing on the screen; of several, or a folded panel and its button, the one that is seen. */
const findThing = (selector: string): Element | undefined =>
  [...document.querySelectorAll(selector)].find(
    (thing) => thing.getClientRects().length > 0,
  )

/**
 * The open step of the tour with its place on the screen, and moving through it. Closing it any
 * way (Done, Skip, Escape, a press elsewhere) ends it, and the plan gets the focus.
 */
export function useTour() {
  const store = useEditorStore()
  const index = useEditor((state) => state.tourStep)
  const setStep = useEditor((state) => state.setTourStep)
  const anchorRef = useRef<Element | null>(null)
  const step = index === null ? undefined : TOUR_STEPS.at(index)

  // While rendering, so that the step's card is placed beside its thing from the first frame.
  if (step)
    anchorRef.current =
      findThing(step.target) ?? document.querySelector(PLAN_TARGET)

  useEffect(() => {
    const thing = step && findThing(step.target)
    if (!thing) return
    thing.setAttribute(MARK, '')
    return () => thing.removeAttribute(MARK)
  }, [step])

  if (index === null || !step) return null
  return {
    step,
    number: index + 1,
    total: TOUR_STEPS.length,
    isLast: index === TOUR_STEPS.length - 1,
    anchorRef,
    back: index === 0 ? null : () => setStep(index - 1),
    next: () => setStep(index === TOUR_STEPS.length - 1 ? null : index + 1),
    close: () => setStep(null),
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault()
      // Also asked when one step's card gives way to the next, which has the focus by then.
      if (store.getState().tourStep === null) focusEditorCanvas()
    },
  }
}
