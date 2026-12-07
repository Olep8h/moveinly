import { cropAroundPlan } from '#/domain'
import { useEditor } from '../../state/EditorStoreProvider'

/**
 * Whether the whole plan image is shown or only the part around what is drawn, and the switch
 * between the two. Cutting it down needs something drawn over the image (`canCutDown`).
 */
export function useUnderlayWholeSheet() {
  const isWhole = useEditor((state) => state.plan.underlay?.crop === undefined)
  const canCutDown = useEditor((state) => {
    const { underlay } = state.plan
    return (
      underlay !== undefined &&
      state.underlayImage !== null &&
      cropAroundPlan(state.plan, underlay, state.underlayImage) !== null
    )
  })
  const setUnderlayWholeSheet = useEditor(
    (state) => state.setUnderlayWholeSheet,
  )
  return {
    isWhole,
    /** False only while the whole image is shown and there is nothing to cut it down to. */
    canChange: !isWhole || canCutDown,
    setWhole: (whole: boolean) => setUnderlayWholeSheet(whole),
  }
}
