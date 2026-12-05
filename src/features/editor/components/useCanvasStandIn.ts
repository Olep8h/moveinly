import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MOTION } from '#/lib/motion'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { standInBox } from './standInBox'

/**
 * The canvas's stand-in (A1): while the canvas loads, the plan as it was opened, where the canvas
 * will draw it (`standInBox`, measured on the workspace), so the editor never opens on an empty
 * canvas; once the canvas has drawn, it fades and goes.
 */
export function useCanvasStandIn() {
  const ref = useRef<HTMLDivElement>(null)
  const store = useEditorStore()
  // The plan as it was opened: nothing is edited before the canvas is there.
  const [opened] = useState(() => store.getState().plan)
  const isDrawn = useEditor((state) => state.canvasSize !== null)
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
    // Konva draws on the next frame; the picture fades once the plan is under it.
    let timer = 0
    const frame = requestAnimationFrame(() => {
      setPhase('fading')
      timer = window.setTimeout(() => setPhase('gone'), MOTION.base * 1000)
    })
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [isDrawn])

  return {
    ref,
    isShown: phase !== 'gone',
    isFading: phase === 'fading',
    plan: opened,
    box: phase === 'gone' ? null : standInBox(opened, size),
  }
}
