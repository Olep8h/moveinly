import { useEffect } from 'react'
import { readDivide, writeDivide } from '#/features/editor/divide/divideVisit'
import type { EditorStore } from '#/features/editor/state/editorStore'

/** Keeps "Divide it with walls" through a reload of the tab, for the project it is open in. Browser only. */
export function useDivideVisit(projectId: string, store: EditorStore) {
  useEffect(() => {
    const { sessionStorage } = window
    const stored = readDivide(sessionStorage, projectId)
    if (stored !== null && store.getState().divideGuide === null)
      store.getState().setDivideGuide(stored)
    return store.subscribe((state, before) => {
      if (state.divideGuide !== before.divideGuide)
        writeDivide(sessionStorage, projectId, state.divideGuide)
    })
  }, [projectId, store])
}
