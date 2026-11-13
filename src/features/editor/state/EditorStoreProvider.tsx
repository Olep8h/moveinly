import { createContext, useContext, useState } from 'react'
import { useStore } from 'zustand'
import { createEditorStore } from './editorStore'
import type { ReactNode } from 'react'
import type { EditorState, EditorStore } from './editorStore'

const EditorStoreContext = createContext<EditorStore | null>(null)

/**
 * Gives the editor below it a store: the one passed in (an opened project),
 * or a new empty one of its own.
 */
export function EditorStoreProvider(props: {
  store?: EditorStore
  children: ReactNode
}) {
  const { children } = props
  const [ownStore] = useState(() => props.store ?? createEditorStore())
  const store = props.store ?? ownStore
  return <EditorStoreContext value={store}>{children}</EditorStoreContext>
}

/** Reads a slice of the editor state. Must be used inside EditorStoreProvider. */
export function useEditor<T>(selector: (state: EditorState) => T): T {
  const store = useContext(EditorStoreContext)
  if (!store)
    throw new Error('useEditor must be used inside EditorStoreProvider')
  return useStore(store, selector)
}

/** The store itself, for event handlers that need the latest state without re-rendering. */
export function useEditorStore(): EditorStore {
  const store = useContext(EditorStoreContext)
  if (!store)
    throw new Error('useEditorStore must be used inside EditorStoreProvider')
  return store
}
