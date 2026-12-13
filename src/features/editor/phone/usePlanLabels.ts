import { useMemo } from 'react'
import { getLocale } from '#/paraglide/runtime'
import { labelWidth } from '../canvas/shapes/metrics'
import { selectedDistanceMarks } from '../components/itemDistanceMarks'
import { useEditor } from '../state/EditorStoreProvider'
import { useIsPhoneLayout } from './EditorLayoutContext'
import { LABEL_LINE_PX, planLabels } from './planLabels'
import type { PlanLabel } from './planLabels'

/** What a phone's plan has written on it (`planLabels.ts`); null on a wider screen, whose canvas labels itself. */
export function usePlanLabels(): PlanLabel[] | null {
  const isPhone = useIsPhoneLayout()
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const canvas = useEditor((state) => state.canvasSize)
  const selection = useEditor((state) => state.selection)
  return useMemo(() => {
    if (!isPhone || !canvas) return null
    const locale = getLocale()
    // The numbers `ItemDistances` writes over the canvas, with their padding.
    const reserved = selectedDistanceMarks(
      plan,
      selection,
      viewport,
      locale,
    ).map(({ middle, text }) => {
      const width = labelWidth(text, false) + 8
      return {
        x: middle.x - width / 2,
        y: middle.y - LABEL_LINE_PX / 2,
        width,
        height: LABEL_LINE_PX,
      }
    })
    return planLabels({
      plan,
      viewport,
      canvas,
      selection,
      reserved,
      measure: labelWidth,
      locale,
    })
  }, [isPhone, plan, viewport, canvas, selection])
}
