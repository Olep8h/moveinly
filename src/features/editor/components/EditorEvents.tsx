import { useEditorEvents } from '../hooks/useEditorEvents'
import { useEditorStore } from '../state/EditorStoreProvider'
import type { EditorView } from '../hooks/useEditorView'

/** Counts the funnel's steps done in this editor (`useEditorEvents`); shows nothing. */
export function EditorEvents(props: { view: EditorView }) {
  useEditorEvents(useEditorStore(), props.view)
  return null
}
