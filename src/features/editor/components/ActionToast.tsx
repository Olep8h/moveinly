import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useEditorToast } from '../hooks/useEditorToast'

/**
 * A short message about what just happened to the plan ("Moved 5 cm away from the door"), with
 * "Undo". It goes after 6 s, or at once when the plan changes again.
 */
export function ActionToast() {
  const toast = useEditorToast()
  return (
    // Always mounted: a live region that appears together with its text is often not announced.
    <div
      role="status"
      data-testid="action-toast"
      className="pointer-events-none absolute bottom-16 left-1/2 z-40 -translate-x-1/2"
    >
      {toast.text !== null && (
        <div
          className="bg-card pointer-events-auto flex items-center gap-1 rounded-xl border py-1 pr-1 pl-4 text-sm shadow-md"
          onMouseEnter={() => toast.setHeld(true)}
          onMouseLeave={() => toast.setHeld(false)}
          onFocus={() => toast.setHeld(true)}
          onBlur={() => toast.setHeld(false)}
        >
          <span className="mr-2">{toast.text}</span>
          {toast.canUndo && (
            <Button variant="ghost" size="sm" onClick={toast.undo}>
              {m.editor_toast_undo()}
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={m.editor_toast_close()}
            onClick={toast.close}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  )
}
