import { ClientOnly, Link } from '@tanstack/react-router'
import { Suspense, lazy, useEffect } from 'react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { pxToMm } from '#/domain'
import { m } from '#/paraglide/messages'
import { EDITOR_CANVAS_ID, focusEditorCanvas } from './canvas/focus'
import { CATALOGUE, templateOf } from './items/catalogue'
import { CalibrationPrompt } from './components/CalibrationPrompt'
import {
  CATALOGUE_DRAG_TYPE,
  CataloguePanel,
} from './components/CataloguePanel'
import { DimensionOverlay } from './components/DimensionOverlay'
import { ItemOverlay } from './components/ItemOverlay'
import { ItemsPanel } from './components/ItemsPanel'
import { Hint } from './components/Hint'
import { RoomsPanel } from './components/RoomsPanel'
import { SelectionPanel } from './components/SelectionPanel'
import { Toolbar } from './components/Toolbar'
import { UnderlayPanel } from './components/UnderlayPanel'
import { VertexOverlay } from './components/VertexOverlay'
import { ViewControls } from './components/ViewControls'
import { WallOverlay } from './components/WallOverlay'
import { ITEM_ROTATION_STEP_DEG } from './state/editorStore'
import {
  EditorStoreProvider,
  useEditorStore,
} from './state/EditorStoreProvider'
import type { ReactNode } from 'react'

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
          <WallOverlay />
          <ItemOverlay />
          <Toolbar />
          <CataloguePanel />
          <CalibrationPrompt />
          <aside
            data-wheel-scroll
            className="absolute top-4 right-4 flex max-h-[calc(100%-6rem)] w-64 flex-col gap-2 overflow-y-auto"
          >
            <SelectionPanel />
            <RoomsPanel />
            <ItemsPanel />
            <UnderlayPanel />
          </aside>
          <ViewControls />
          <Hint />
        </Workspace>
      </div>
    </EditorStoreProvider>
  )
}

/** True when a key press belongs to a text field and must not be treated as a shortcut. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      // An open menu uses letters for type-ahead and Escape to close.
      target.closest('[role="menu"]') !== null)
  )
}

/** True when Space on this element already means "activate it". */
function isActivatedBySpace(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    ['BUTTON', 'A', 'SUMMARY'].includes(target.tagName)
  )
}

/**
 * The area under the header.
 * While it is mounted, editor shortcuts work wherever the focus is on the page
 * (also on the body, where focus lands when a focused control disappears).
 */
function Workspace({ children }: { children: ReactNode }) {
  const store = useEditorStore()

  useEffect(() => {
    // A drag, or a key held down, is one step to undo however many changes it makes.
    // The group opens on the first movement of a press, after any field has applied its value on blur.
    let isDragGroupOpen = false
    const onPointerMove = (event: PointerEvent) => {
      if (event.buttons === 0 || isDragGroupOpen) return
      isDragGroupOpen = true
      store.getState().beginHistoryGroup()
    }
    const endHistoryGroup = () => {
      isDragGroupOpen = false
      store.getState().endHistoryGroup()
    }
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.repeat) return
      store.getState().endHistoryGroup()
      store.getState().beginHistoryGroup()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        // In a text field these keys undo typing, as everywhere.
        if (isTyping(event.target)) return
        const key = event.key.toLowerCase()
        const state = store.getState()
        if (key === 'd') {
          // Also when nothing can be duplicated: the browser's bookmark dialog must not open over the plan.
          if (state.selection?.kind === 'item')
            state.duplicateItem(state.selection.id)
        } else if (key === 'z' && event.shiftKey) state.redo()
        else if (key === 'z') state.undo()
        else if (key === 'y' && !event.shiftKey) state.redo()
        else return
        event.preventDefault()
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isTyping(event.target)) return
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
        case 'w':
        case 'W':
          state.setTool('wall')
          break
        case 'd':
        case 'D':
          state.setTool('door')
          break
        case 'o':
        case 'O':
          state.setTool('window')
          break
        case 'n':
        case 'N':
          // Walks the selection through everything on the plan: the way to reach a wall,
          // door or window without the pointer.
          state.selectNext(event.shiftKey ? -1 : 1)
          break
        case 'h':
        case 'H':
        case 'f':
        case 'F':
          // H moves the hinges of the selected door to its other side, F makes it open the other way.
          if (state.selection?.kind !== 'opening') return
          state.flipDoor(
            state.selection.id,
            event.key.toLowerCase() === 'h' ? 'hinge' : 'swing',
          )
          break
        case 'q':
        case 'Q':
        case 'e':
        case 'E': {
          // Q and E turn the selected item: 15 degrees, a quarter turn with Shift.
          if (state.selection?.kind !== 'item') return
          const direction = event.key.toLowerCase() === 'q' ? -1 : 1
          state.rotateItem(
            state.selection.id,
            direction * (event.shiftKey ? 90 : ITEM_ROTATION_STEP_DEG),
          )
          break
        }
        case ' ':
          // Space + drag pans. On a button Space keeps its usual meaning.
          if (isActivatedBySpace(event.target)) return
          state.setPanKeyHeld(true)
          break
        case 'Escape':
          // Step back once: drop the draft, then leave the tool, then clear the selection.
          if (
            state.draftRect ||
            state.draftPolygon ||
            state.draftWall ||
            state.calibration?.a
          )
            state.clearDraft()
          else if (state.tool !== 'select') state.setTool('select')
          else state.select(null)
          break
        case 'Delete':
        case 'Backspace':
          if (state.draftPolygon) {
            // While drawing by points, step back one corner.
            state.removeLastDraftPolygonPoint()
            break
          }
          if (!state.selection) return
          state.deleteSelection()
          break
        default:
          return
      }
      event.preventDefault()
    }

    const releasePanKey = () => store.getState().setPanKeyHeld(false)
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') releasePanKey()
    }

    // Anywhere on the page, a dropped file must not make the browser open it: the plan would be lost.
    const blockFileNavigation = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', blockFileNavigation)
    window.addEventListener('drop', blockFileNavigation)

    document.addEventListener('pointermove', onPointerMove, true)
    document.addEventListener('pointerup', endHistoryGroup, true)
    document.addEventListener('pointercancel', endHistoryGroup, true)
    document.addEventListener('keydown', onKeyDownCapture, true)
    document.addEventListener('keyup', endHistoryGroup, true)
    window.addEventListener('blur', endHistoryGroup)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releasePanKey)
    return () => {
      window.removeEventListener('dragover', blockFileNavigation)
      window.removeEventListener('drop', blockFileNavigation)
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerup', endHistoryGroup, true)
      document.removeEventListener('pointercancel', endHistoryGroup, true)
      document.removeEventListener('keydown', onKeyDownCapture, true)
      document.removeEventListener('keyup', endHistoryGroup, true)
      window.removeEventListener('blur', endHistoryGroup)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releasePanKey)
    }
  }, [store])

  return (
    <main
      className="relative min-h-0 flex-1 overflow-hidden"
      // A plan image can be dropped anywhere on the workspace.
      onDragOver={(event) => {
        const { types } = event.dataTransfer
        if (types.includes('Files') || types.includes(CATALOGUE_DRAG_TYPE))
          event.preventDefault()
      }}
      onDrop={(event) => {
        const kind = event.dataTransfer.getData(CATALOGUE_DRAG_TYPE)
        const entry = CATALOGUE.find((candidate) => candidate.kind === kind)
        const canvas = document.getElementById(EDITOR_CANVAS_ID)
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
      }}
    >
      {children}
    </main>
  )
}
