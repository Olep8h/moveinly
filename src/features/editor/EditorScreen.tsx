import { ClientOnly, Link } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { m } from '#/paraglide/messages'
import { DimensionOverlay } from './components/DimensionOverlay'
import { Hint } from './components/Hint'
import { RoomsPanel } from './components/RoomsPanel'
import { Toolbar } from './components/Toolbar'
import { VertexOverlay } from './components/VertexOverlay'
import { ViewControls } from './components/ViewControls'
import {
  EditorStoreProvider,
  useEditorStore,
} from './state/EditorStoreProvider'
import type { KeyboardEvent, ReactNode } from 'react'

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(() => import('./canvas/EditorCanvas'))

export function EditorScreen() {
  return (
    <EditorStoreProvider>
      <div className="flex h-dvh flex-col">
        <header className="bg-card flex h-12 shrink-0 items-center justify-between border-b px-4">
          <Link
            to="/"
            className="focus-visible:ring-ring rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2"
          >
            {m.app_name()}
          </Link>
          <LocaleSwitcher />
        </header>
        <Workspace>
          <h1 className="sr-only">{m.editor_title()}</h1>
          <ClientOnly>
            <Suspense>
              <EditorCanvas />
            </Suspense>
          </ClientOnly>
          <DimensionOverlay />
          <VertexOverlay />
          <Toolbar />
          <RoomsPanel />
          <ViewControls />
          <Hint />
        </Workspace>
      </div>
    </EditorStoreProvider>
  )
}

/** The area under the header. Owns the shortcuts that work wherever the focus is inside it. */
function Workspace({ children }: { children: ReactNode }) {
  const store = useEditorStore()

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const state = store.getState()

    switch (event.key) {
      case 'v':
      case 'V':
        state.setTool('select')
        break
      case 'r':
      case 'R':
        state.setTool('rect')
        break
      case 'p':
      case 'P':
        state.setTool('polygon')
        break
      case 'Escape':
        // Step back once: drop the draft, then leave the tool, then clear the selection.
        if (state.draftRect || state.draftPolygon) state.clearDraft()
        else if (state.tool !== 'select') state.setTool('select')
        else state.selectRoom(null)
        break
      case 'Delete':
      case 'Backspace':
        if (state.draftPolygon) {
          // While drawing by points, step back one corner.
          state.removeLastDraftPolygonPoint()
          break
        }
        if (!state.selectedRoomId) return
        state.deleteRoom(state.selectedRoomId)
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    // Not an interactive element itself: it only catches shortcuts bubbling up from the controls inside.
    <main className="relative min-h-0 flex-1" onKeyDown={onKeyDown}>
      {children}
    </main>
  )
}
