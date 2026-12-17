import { useMemo } from 'react'
import { useEditor } from '../state/EditorStoreProvider'
import { openDraft } from './openDraft'
import { snapCatch } from './snapCatch'

/** The point that follows the pointer while drawing, and what it has caught; null when nothing is drawn. */
export function useDrawnPoint() {
  const plan = useEditor((state) => state.plan)
  const draftRect = useEditor((state) => state.draftRect)
  const draftWall = useEditor((state) => state.draftWall)
  const draftPolygon = useEditor((state) => state.draftPolygon)
  const hoverPoint = useEditor((state) => state.hoverPoint)
  return useMemo(() => {
    const draft = openDraft({ draftRect, draftWall, draftPolygon })
    const point = draft?.end ?? hoverPoint
    if (!point) return null
    // A corner of a rectangle is not on a line from its start: only what it touches is named.
    const start = draft?.shape === 'line' ? draft.start : null
    return { point, caught: snapCatch(plan, start, point) }
  }, [plan, draftRect, draftWall, draftPolygon, hoverPoint])
}
