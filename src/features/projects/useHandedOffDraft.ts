import { useEffect, useRef } from 'react'
import { takeHandedOffDraft } from '#/features/planFromPicture/draftHandOff'
import type { HandedOffPlan } from '#/features/planFromPicture/draftHandOff'
import type { EditorStore } from '#/features/editor/state/editorStore'

/**
 * A draft sent here by "Use this draft", or the box made from the flat's size (`/projects/new`): taken once when the project opens and
 * put on the plan as one undo step once the canvas has its size; the view then fits the draft's
 * rooms (`applyPlanDraft`), whether the picture has loaded yet or not. Browser only.
 */
export function useHandedOffDraft(projectId: string, store: EditorStore) {
  // Kept across React's second run of effects in development, so it is taken only once.
  const handedOff = useRef<HandedOffPlan | null | undefined>(undefined)
  useEffect(() => {
    if (handedOff.current === undefined)
      handedOff.current = takeHandedOffDraft(projectId)
    const apply = () => {
      const draft = handedOff.current
      if (!draft || store.getState().canvasSize === null) return false
      handedOff.current = null
      store.getState().applyPlanDraft(draft.plan, draft.layout)
      return true
    }
    if (apply()) return
    const unsubscribe = store.subscribe(() => {
      if (apply()) unsubscribe()
    })
    return unsubscribe
  }, [projectId, store])
}
