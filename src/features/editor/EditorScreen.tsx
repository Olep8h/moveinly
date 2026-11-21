import { ClientOnly, Link } from '@tanstack/react-router'
import { Component, Suspense, lazy, useEffect, useRef, useState } from 'react'
import { LocaleSwitcher } from '#/components/layout/LocaleSwitcher'
import { Button } from '#/components/ui/button'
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
import { OpeningOverlay } from './components/OpeningOverlay'
import { ItemsPanel } from './components/ItemsPanel'
import { Hint } from './components/Hint'
import { RoomsPanel } from './components/RoomsPanel'
import { SelectionPanel } from './components/SelectionPanel'
import { ProductDialog } from '#/features/products/components/ProductDialog'
import { ShoppingListDialog } from '#/features/products/components/ShoppingListDialog'
import { ShoppingPanel } from '#/features/products/components/ShoppingPanel'
import { Toolbar } from './components/Toolbar'
import { UnderlayPanel } from './components/UnderlayPanel'
import { VertexOverlay } from './components/VertexOverlay'
import { ViewControls } from './components/ViewControls'
import { WallOverlay } from './components/WallOverlay'
import { ITEM_ROTATION_STEP_DEG } from './state/editorStore'
import {
  EditorStoreProvider,
  useEditor,
  useEditorStore,
} from './state/EditorStoreProvider'
import type { ReactNode } from 'react'
import type { EditorStore } from './state/editorStore'

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(() => import('./canvas/EditorCanvas'))
// three.js is large: it is fetched when the 3D view is first opened, not with the editor.
const PlanView3D = lazy(() => import('#/features/viewer3d/PlanView3D'))

/**
 * The plan editor: a header and the workspace under it.
 * With a `store` it edits that store's plan (an opened project); without one it starts
 * from an empty plan that lives as long as the page. `header` replaces the default header content.
 */
export function EditorScreen(props: {
  store?: EditorStore
  header?: ReactNode
  /** A notice shown across the top, under the header. */
  banner?: ReactNode
}) {
  /** The plan to draw on, or the model to look at. The model is a view of the same plan, never edited. */
  const [view, setView] = useState<'plan' | 'model'>('plan')
  // Coming back from the model, the plan gets the keyboard focus again, so that arrows and
  // shortcuts act on it at once. (The model takes the focus itself when it appears.)
  const hasSwitchedRef = useRef(false)
  useEffect(() => {
    if (view === 'model') hasSwitchedRef.current = true
    else if (hasSwitchedRef.current) {
      // The canvas is mounted a moment after the switch.
      const timer = setTimeout(focusEditorCanvas, 50)
      return () => clearTimeout(timer)
    }
  }, [view])

  return (
    <EditorStoreProvider store={props.store}>
      <div className="flex h-dvh flex-col">
        <header className="bg-card relative flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
          {props.header ?? (
            <>
              <Link
                to="/"
                className="focus-visible:ring-ring rounded-sm text-sm font-semibold tracking-tight outline-none focus-visible:ring-2"
              >
                {m.app_name()}
              </Link>
              <LocaleSwitcher />
            </>
          )}
          <ViewSwitch view={view} onChange={setView} />
        </header>
        {props.banner}
        {view === 'model' ? (
          <main className="relative min-h-0 flex-1 overflow-hidden">
            <h1 className="sr-only">{m.view3d_label()}</h1>
            <ClientOnly>
              <Suspense
                fallback={
                  <p
                    role="status"
                    className="text-muted-foreground absolute inset-0 flex items-center justify-center"
                  >
                    {m.projects_loading()}
                  </p>
                }
              >
                <ModelErrorBoundary onBack={() => setView('plan')}>
                  <ModelView />
                </ModelErrorBoundary>
              </Suspense>
            </ClientOnly>
          </main>
        ) : (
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
            <OpeningOverlay />
            <ItemOverlay />
            <Toolbar />
            <CataloguePanel />
            <CalibrationPrompt />
            <aside
              data-wheel-scroll
              className="absolute top-4 right-4 flex max-h-[calc(100%-6rem)] w-64 flex-col gap-2 overflow-y-auto"
            >
              <SelectionPanel />
              <ShoppingPanel />
              <RoomsPanel />
              <ItemsPanel />
              <UnderlayPanel />
            </aside>
            <ViewControls />
            <Hint />
            <ShoppingListDialog />
            <ProductDialog />
          </Workspace>
        )}
      </div>
    </EditorStoreProvider>
  )
}

/**
 * Keeps a failure of the 3D view (its code could not be fetched, the graphics card refused)
 * from taking the editor down with it: the plan is one click away.
 */
class ModelErrorBoundary extends Component<
  { onBack: () => void; children: ReactNode },
  { hasFailed: boolean }
> {
  state = { hasFailed: false }

  static getDerivedStateFromError() {
    return { hasFailed: true }
  }

  render() {
    if (!this.state.hasFailed) return this.props.children
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-muted-foreground text-pretty">
          {m.view3d_failed()}
        </p>
        <Button variant="secondary" onClick={this.props.onBack}>
          {m.view3d_back()}
        </Button>
      </div>
    )
  }
}

/** The model of the plan that is being edited. */
function ModelView() {
  const plan = useEditor((state) => state.plan)
  return <PlanView3D plan={plan} />
}

/**
 * The switch between the plan and its 3D model, in the middle of the header.
 * The keys 2 and 3 do the same from anywhere outside a text field.
 */
function ViewSwitch(props: {
  view: 'plan' | 'model'
  onChange: (view: 'plan' | 'model') => void
}) {
  const { onChange } = props
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (isTyping(event.target)) return
      // By position as well as by character: on a Czech keyboard the digit row types letters.
      if (event.key === '2' || event.code === 'Digit2') onChange('plan')
      else if (event.key === '3' || event.code === 'Digit3') onChange('model')
      else return
      event.preventDefault()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onChange])

  return (
    <div
      role="group"
      aria-label={m.view_switch_label()}
      className="bg-muted absolute top-1/2 left-1/2 grid -translate-x-1/2 -translate-y-1/2 grid-cols-2 gap-0.5 rounded-md p-0.5"
    >
      {(
        [
          ['plan', m.view_2d(), '2'],
          ['model', m.view_3d(), '3'],
        ] as const
      ).map(([view, label, key]) => (
        <button
          key={view}
          type="button"
          aria-pressed={props.view === view}
          aria-keyshortcuts={key}
          title={`${label} (${key})`}
          className="aria-pressed:bg-card focus-visible:ring-ring text-muted-foreground aria-pressed:text-foreground rounded-sm px-3 py-1 text-sm font-medium outline-none focus-visible:ring-2 aria-pressed:shadow-xs"
          onClick={() => onChange(view)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** True when a key press belongs to a text field and must not be treated as a shortcut. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
      // An open menu uses letters for type-ahead and Escape to close; a dialog is not the plan.
      target.closest('[role="menu"], [role="dialog"], [role="alertdialog"]') !==
        null)
  )
}

/** True when a drag is over the plan itself, not over a panel that floats above it. */
function isOnCanvas(target: EventTarget | null): boolean {
  const canvas = document.getElementById(EDITOR_CANVAS_ID)
  return canvas !== null && target instanceof Node && canvas.contains(target)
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
    /** Keys that are down now and can change the plan (so not Shift, Alt and the like). */
    const heldKeys = new Set<string>()
    const isModifier = (event: KeyboardEvent) =>
      ['Shift', 'Alt', 'Control', 'Meta', 'CapsLock'].includes(event.key)

    const onPointerMove = (event: PointerEvent) => {
      if (event.buttons === 0) {
        // The button was released where no pointerup reached us (outside the window, say).
        if (isDragGroupOpen) endDragGroup()
        return
      }
      if (isDragGroupOpen) return
      isDragGroupOpen = true
      store.getState().beginHistoryGroup()
    }
    const endDragGroup = () => {
      if (!isDragGroupOpen) return
      isDragGroupOpen = false
      store.getState().endHistoryGroup()
      // Keys still held after the drag start a group of their own.
      if (heldKeys.size > 0) store.getState().beginHistoryGroup()
    }
    const onKeyDownCapture = (event: KeyboardEvent) => {
      // Alt switches snapping off in the middle of a drag: modifiers never start or end a step.
      if (isModifier(event) || event.repeat) return
      // A key that is "pressed again" without having been released: its keyup was lost.
      const isFresh = heldKeys.size === 0 || heldKeys.has(event.code)
      if (isFresh) heldKeys.clear()
      heldKeys.add(event.code)
      if (isFresh && !isDragGroupOpen) {
        store.getState().endHistoryGroup()
        store.getState().beginHistoryGroup()
      }
    }
    const onKeyUpCapture = (event: KeyboardEvent) => {
      if (isModifier(event)) return
      heldKeys.delete(event.code)
      // The step ends when the last held key is released: two arrows held together are one move.
      if (heldKeys.size === 0 && !isDragGroupOpen)
        store.getState().endHistoryGroup()
    }
    const endAllGroups = () => {
      heldKeys.clear()
      isDragGroupOpen = false
      store.getState().endHistoryGroup()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        // In a text field these keys undo typing, as everywhere (checked below).
        const key = event.key.toLowerCase()
        const state = store.getState()
        if (
          key === 'd' &&
          event.target instanceof HTMLElement &&
          event.target.closest('[role="menu"]')
        ) {
          // With the context menu open, Ctrl+D must still not open the bookmark dialog.
          event.preventDefault()
          return
        }
        if (isTyping(event.target)) return
        if (key === 'd') {
          // Also when nothing can be duplicated: the browser's bookmark dialog must not open over the plan.
          if (state.selection?.kind === 'item')
            state.duplicateItem(state.selection.id)
          else if (state.selection?.kind === 'structure')
            state.duplicateStructure(state.selection.id)
          else if (state.selection?.kind === 'opening')
            state.duplicateOpening(state.selection.id)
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
        case 'c':
        case 'C':
          state.setTool('column')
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
        case 'b':
        case 'B': {
          // B opens the product of the selected item (or the form for a new one); Shift+B the shopping list.
          if (event.shiftKey) {
            state.setShoppingListOpen(true)
            break
          }
          const { selection } = state
          if (selection?.kind !== 'item') return
          const productId = state.plan.items.find(
            (item) => item.id === selection.id,
          )?.productId
          state.openProductEditor(
            productId === undefined ? { itemId: selection.id } : { productId },
          )
          break
        }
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
          const { selection } = state
          const direction = event.key.toLowerCase() === 'q' ? -1 : 1
          const turn =
            direction * (event.shiftKey ? 90 : ITEM_ROTATION_STEP_DEG)
          if (selection?.kind === 'item') state.rotateItem(selection.id, turn)
          else if (selection?.kind === 'structure') {
            const column = state.plan.structures.find(
              (entry) => entry.id === selection.id,
            )
            if (column)
              state.setStructureRotation(column.id, column.rotation + turn)
          } else return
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
    document.addEventListener('pointerup', endDragGroup, true)
    document.addEventListener('pointercancel', endDragGroup, true)
    document.addEventListener('keydown', onKeyDownCapture, true)
    document.addEventListener('keyup', onKeyUpCapture, true)
    window.addEventListener('blur', endAllGroups)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releasePanKey)
    return () => {
      // The workspace goes away (the 3D view is shown): nothing may stay half done behind it.
      // A key or a button released after this is never seen here.
      endAllGroups()
      releasePanKey()
      store.getState().clearDraft()
      window.removeEventListener('dragover', blockFileNavigation)
      window.removeEventListener('drop', blockFileNavigation)
      document.removeEventListener('pointermove', onPointerMove, true)
      document.removeEventListener('pointerup', endDragGroup, true)
      document.removeEventListener('pointercancel', endDragGroup, true)
      document.removeEventListener('keydown', onKeyDownCapture, true)
      document.removeEventListener('keyup', onKeyUpCapture, true)
      window.removeEventListener('blur', endAllGroups)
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
        // A plan image can be dropped anywhere; furniture only on the plan itself.
        if (
          types.includes('Files') ||
          (types.includes(CATALOGUE_DRAG_TYPE) && isOnCanvas(event.target))
        )
          event.preventDefault()
      }}
      onDrop={(event) => {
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
      }}
    >
      {children}
    </main>
  )
}
