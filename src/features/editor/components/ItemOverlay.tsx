import { useEditor } from '../state/EditorStoreProvider'
import { ItemHandlesView } from './ItemHandlesView'

/** The handles of the selected furniture item or column, laid over the canvas. Nothing when neither is selected. */
export function ItemOverlay() {
  const item = useEditor((state) =>
    state.selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === state.selection?.id) ??
        null)
      : null,
  )
  const structure = useEditor((state) =>
    state.selection?.kind === 'structure'
      ? (state.plan.structures.find(
          (entry) => entry.id === state.selection?.id,
        ) ?? null)
      : null,
  )
  // A column is placed, turned and sized exactly like an item: same handles.
  const target = item ?? structure
  if (!target) return null
  return (
    <ItemHandlesView
      key={target.id}
      target={target}
      isStructure={item === null}
    />
  )
}
