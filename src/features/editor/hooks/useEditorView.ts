import { useCallback, useEffect, useRef, useState } from 'react'
import { leaveModel } from '#/features/viewer3d/modelExit'
import { focusEditorCanvas } from '../canvas/focus'
import { isTyping } from '../keyboard/eventTargets'

/** The plan to draw on, or the model to look at. The model is a view of the same plan, never edited. */
export type EditorView = 'plan' | 'model'

/**
 * Which of the two views the editor shows. The keys 2 and 3 switch from anywhere outside a
 * text field; coming back from the model, the plan gets the keyboard focus again.
 */
export function useEditorView() {
  const [view, setShownView] = useState<EditorView>('plan')
  const viewRef = useRef(view)
  viewRef.current = view
  // From the model back to the plan, the model's camera first swings to the plan's view (A2).
  const setView = useCallback((next: EditorView) => {
    if (next === 'plan' && viewRef.current === 'model')
      leaveModel(() => setShownView('plan'))
    else setShownView(next)
  }, [])

  // Coming back from the model, the plan gets the keyboard focus again, so that arrows and
  // shortcuts act on it at once. (The model takes the focus itself when it appears.)
  const hasSwitchedRef = useRef(false)
  useEffect(() => {
    if (view === 'model') hasSwitchedRef.current = true
    else if (hasSwitchedRef.current) {
      // The canvas is mounted a moment after the switch.
      const timer = setTimeout(focusEditorCanvas, 50)
      return () => clearTimeout(timer)
    }
  }, [view])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isTyping(event.target)) return
      // By position as well as by character: on a Czech keyboard the digit row types letters.
      if (event.key === '2' || event.code === 'Digit2') setView('plan')
      else if (event.key === '3' || event.code === 'Digit3') setView('model')
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [setView])

  return { view, setView }
}
