import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import {
  isLeavingEditor,
  setLeavingEditor,
  subscribeLeavingEditor,
} from '#/features/projects/leavingEditor'
import { afterTransition } from '#/features/projects/projectTransition'
import { MOTION } from '#/lib/motion'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { pictureBox, standInBox } from './standInBox'

/**
 * The canvas's stand-in (A1). While the canvas loads: the plan as it was opened, where the canvas
 * will draw it (`standInBox`, measured on the workspace), until the canvas has drawn and the
 * transition from the card is over; then it fades and goes. While the editor is left with the
 * transition back to the card: the plan where the canvas shows it now (`pictureBox`).
 */
export function useCanvasStandIn() {
  const ref = useRef<HTMLDivElement>(null)
  const store = useEditorStore()
  // The plan as it was opened: nothing is edited before the canvas is there.
  const [opened] = useState(() => store.getState().plan)
  const isDrawn = useEditor((state) => state.canvasSize !== null)
  const isLeaving = useSyncExternalStore(
    subscribeLeavingEditor,
    isLeavingEditor,
    () => false,
  )
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  )
  const [phase, setPhase] = useState<'shown' | 'fading' | 'gone'>('shown')

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setSize({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!isDrawn) return
    // Konva draws on the next frame; the picture fades once the plan is under it, and not before
    // the transition from the project's card is over (it ends on this picture).
    let isCancelled = false
    let timer = 0
    let frame = 0
    void afterTransition().then(() => {
      if (isCancelled) return
      frame = requestAnimationFrame(() => {
        setPhase('fading')
        timer = window.setTimeout(() => setPhase('gone'), MOTION.base * 1000)
      })
    })
    return () => {
      isCancelled = true
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [isDrawn])

  // The editor is gone once it has been left.
  useEffect(() => () => setLeavingEditor(false), [])

  if (isLeaving) {
    // Read once, as the transition takes its picture: the plan and the view as they are now.
    const { plan, viewport } = store.getState()
    return {
      ref,
      isShown: true,
      isFading: false,
      plan,
      box: pictureBox(plan, viewport),
    }
  }
  return {
    ref,
    isShown: phase !== 'gone',
    isFading: phase === 'fading',
    plan: opened,
    box: phase === 'gone' ? null : standInBox(opened, size),
  }
}
