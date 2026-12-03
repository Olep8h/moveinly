import { useEffect, useRef } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'

/**
 * Calls `reveal` when the plan image needs the "Project" tab: a new image was added (also by a
 * drop on the plan, from any tab: "Set scale" is the next step) or a file was refused or an image
 * could not be shown (the message is there). It runs inside the store's change, so the tab is
 * shown in the same render as the message and its alert is read out.
 */
export function useRevealProjectTab(reveal: () => void): void {
  const store = useEditorStore()
  const latest = useRef(reveal)
  latest.current = reveal
  useEffect(
    () =>
      store.subscribe((state, previous) => {
        const imageId = state.plan.underlay?.imageId
        const added =
          imageId !== undefined && imageId !== previous.plan.underlay?.imageId
        const refused =
          state.underlayError !== null &&
          state.underlayError !== previous.underlayError
        if (added || refused) latest.current()
      }),
    [store],
  )
}
