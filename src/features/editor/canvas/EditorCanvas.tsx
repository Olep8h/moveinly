import { useRef } from 'react'
import { ContextMenu, ContextMenuTrigger } from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { SelectionMenu } from '../components/SelectionMenu'
import { useEditor } from '../state/EditorStoreProvider'
import { PlanStage } from './PlanStage'
import { EDITOR_CANVAS_ID } from './focus'
import { useCanvasKeys } from './useCanvasKeys'
import { useCanvasPointer } from './useCanvasPointer'
import { useCanvasViewport } from './useCanvasViewport'
import { useOwedFocus } from './useOwedFocus'
import { useViewAttribute } from './useViewAttribute'

/** Tailwind needs whole class names in the source: one per cursor a wall can have. */
const WALL_CURSOR_CLASS = {
  'ew-resize': 'cursor-ew-resize',
  'ns-resize': 'cursor-ns-resize',
  'nwse-resize': 'cursor-nwse-resize',
  'nesw-resize': 'cursor-nesw-resize',
  none: 'cursor-default',
} as const

/**
 * The plan canvas.
 * Mouse: wheel zooms at the cursor; drag on empty space pans; drag a room to move it.
 * Room tool: drag to draw a rectangle. Room by points tool: click to place corners,
 * click the first corner (or double-click, or press Enter) to finish.
 * Middle button or Space + drag always pans.
 * Touch: one finger does the same as the mouse, two fingers pan and pinch-zoom.
 * Keyboard (when focused): arrows move the selected room or pan, + and - zoom, 0 resets the view,
 * Enter with the Room tool adds a room in the middle of the view.
 * Hold Alt while drawing or moving to turn snapping off.
 */
export default function EditorCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  useCanvasViewport(containerRef)
  useOwedFocus(containerRef)
  useViewAttribute(containerRef)
  const pointer = useCanvasPointer()
  const onKeyDown = useCanvasKeys()
  const tool = useEditor((state) => state.tool)
  const isPanKeyHeld = useEditor((state) => state.isPanKeyHeld)

  const cursorClass = isPanKeyHeld
    ? 'cursor-grab active:cursor-grabbing'
    : tool === 'select'
      ? WALL_CURSOR_CLASS[pointer.wallCursor ?? 'none']
      : 'cursor-crosshair'

  return (
    // Not modal: the plan and the panels stay reachable (and readable by a screen reader) under the menu,
    // and a click elsewhere both closes it and does what it was meant to do.
    <ContextMenu modal={false}>
      {/* The handler is given to the trigger, not to the canvas element: only then does cancelling
          the event also stop the menu from opening (with nothing selected it would stay open, unseen). */}
      <ContextMenuTrigger asChild onContextMenu={pointer.onContextMenu}>
        <div
          ref={containerRef}
          role="application"
          aria-label={m.editor_canvas_label()}
          aria-describedby="editor-canvas-help"
          tabIndex={0}
          id={EDITOR_CANVAS_ID}
          data-testid="editor-canvas"
          className={`focus-visible:ring-ring absolute inset-0 touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset ${cursorClass}`}
          {...pointer.handlers}
          onKeyDown={onKeyDown}
        >
          <p id="editor-canvas-help" className="sr-only">
            {m.editor_canvas_help()}
          </p>
          <PlanStage />
        </div>
      </ContextMenuTrigger>
      <SelectionMenu />
    </ContextMenu>
  )
}
