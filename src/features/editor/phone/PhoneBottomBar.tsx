import { Plus, Redo2, ScanSearch, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { FurnitureSheet } from './FurnitureSheet'

const UNDO_ATTRIBUTE = 'data-phone-undo'

/**
 * A phone's bar under the plan while nothing is selected: "Add furniture" (the furniture list in a
 * sheet the height of the screen), Undo, Redo, and the whole plan in view.
 */
export function PhoneBottomBar() {
  const canUndo = useEditor((state) => state.canUndo)
  const canRedo = useEditor((state) => state.canRedo)
  const undo = useEditor((state) => state.undo)
  const redo = useEditor((state) => state.redo)
  const resetView = useEditor((state) => state.resetView)
  const [isAdding, setIsAdding] = useState(false)
  return (
    <div
      role="group"
      aria-label={m.editor_phone_bar_label()}
      data-testid="phone-bar"
      className="bg-card absolute inset-x-0 bottom-0 z-20 flex items-center gap-1 border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      <Button
        className="h-11 flex-1"
        aria-haspopup="dialog"
        onClick={() => setIsAdding(true)}
      >
        <Plus />
        {m.editor_phone_add_furniture()}
      </Button>
      {/* aria-disabled keeps the buttons focusable: the focus is put on Undo after a delete. */}
      <Button
        variant="ghost"
        className="size-11 aria-disabled:opacity-40"
        aria-label={m.editor_undo()}
        title={m.editor_undo()}
        aria-disabled={!canUndo}
        {...{ [UNDO_ATTRIBUTE]: '' }}
        onClick={() => canUndo && undo()}
      >
        <Undo2 />
      </Button>
      <Button
        variant="ghost"
        className="size-11 aria-disabled:opacity-40"
        aria-label={m.editor_redo()}
        title={m.editor_redo()}
        aria-disabled={!canRedo}
        onClick={() => canRedo && redo()}
      >
        <Redo2 />
      </Button>
      <Button
        variant="ghost"
        className="size-11"
        aria-label={m.editor_reset_view()}
        title={m.editor_reset_view()}
        onClick={resetView}
      >
        <ScanSearch />
      </Button>
      <FurnitureSheet open={isAdding} onOpenChange={setIsAdding} />
    </div>
  )
}

/** Puts the focus on the phone bar's Undo (after a piece was deleted from its sheet). */
export function focusPhoneUndo(): void {
  document.querySelector<HTMLElement>(`[${UNDO_ATTRIBUTE}]`)?.focus()
}
