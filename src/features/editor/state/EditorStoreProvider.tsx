import { createContext, useContext, useState } from 'react'
import { useStore } from 'zustand'
import { createEditorStore } from './editorStore'
import type { ReactNode } from 'react'
import type { EditorState, EditorStore } from './editorStore'

const EditorStoreContext = createContext<EditorStore | null>(null)

export function EditorStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createEditorStore)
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
