import { pxToMm } from '#/domain'
import { EDITOR_CANVAS_ID, focusEditorCanvas } from '../canvas/focus'
import { CATALOGUE_DRAG_TYPE } from '../components/CataloguePanel'
import { CATALOGUE, templateOf } from '../items/catalogue'
import { isOnCanvas } from '../keyboard/eventTargets'
import { useEditorStore } from '../state/EditorStoreProvider'
import type { DragEvent } from 'react'

/**
 * What can be dropped on the workspace: furniture dragged from the catalogue (onto the plan
 * itself), and a plan image as a file (anywhere). Returns the handlers for the workspace element.
 */
export function useWorkspaceDrop() {
  const store = useEditorStore()
  return {
    onDragOver: (event: DragEvent) => {
      const { types } = event.dataTransfer
      // A plan image can be dropped anywhere; furniture only on the plan itself.
      if (
        types.includes('Files') ||
        (types.includes(CATALOGUE_DRAG_TYPE) && isOnCanvas(event.target))
      )
        event.preventDefault()
    },
    onDrop: (event: DragEvent) => {
      const kind = event.dataTransfer.getData(CATALOGUE_DRAG_TYPE)
      const entry = CATALOGUE.find((candidate) => candidate.kind === kind)
      const canvas = document.getElementById(EDITOR_CANVAS_ID)
      if (kind !== '' && !isOnCanvas(event.target)) {
        // Let go over a panel: the user changed their mind.
        event.preventDefault()
        return
      }
      if (entry && canvas) {
        // Furniture dragged from the catalogue lands where it is dropped.
        event.preventDefault()
        const rect = canvas.getBoundingClientRect()
        const state = store.getState()
        state.addItem(
          templateOf(entry),
          pxToMm(
            { x: event.clientX - rect.left, y: event.clientY - rect.top },
            state.viewport,
          ),
        )
        focusEditorCanvas()
        return
      }
      const file = event.dataTransfer.files.item(0)
      if (!file) return
      event.preventDefault()
      void store.getState().addUnderlayFile(file)
    },
  }
}
