import { X } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { isDividingFlat } from '../divide/isDividingFlat'
import { useIsPhoneLayout } from '../phone/EditorLayoutContext'
import { useEditor } from '../state/EditorStoreProvider'
import { useEditorToast } from '../hooks/useEditorToast'

/**
 * A short message about what just happened to the plan ("Moved 5 cm away from the door"), with
 * "Undo". It goes after 6 s, or at once when the plan changes again.
 */
export function ActionToast() {
  const toast = useEditorToast()
  const isShown = toast.text !== null
  const isDividing = useEditor(isDividingFlat)
  const isPhone = useIsPhoneLayout()
  return (
    <div
      data-testid="action-toast"
      // As wide as its words, up to the plan's width: centred by `left`, it would else get half of it.
      className={cn(
        'pointer-events-none absolute left-1/2 z-40 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2',
        // Over the dividing panel, which is taller than the hint line.
        isDividing && !isPhone ? 'bottom-48' : 'bottom-16',
      )}
    >
      <div
        className={cn(
          'flex items-center gap-1 text-sm',
          isShown &&
            'bg-card pointer-events-auto rounded-xl border py-1 pr-1 pl-4 shadow-md',
        )}
        onMouseEnter={() => toast.setHeld(true)}
        onMouseLeave={() => toast.setHeld(false)}
        onFocus={() => toast.setHeld(true)}
        onBlur={() => toast.setHeld(false)}
      >
        {/* Only the message is the live region, always mounted (one that appears together with
            its text is often not announced); the buttons are outside it, so they are not read
            out with every message. */}
        <span role="status" className={cn(isShown && 'mr-2')}>
          {toast.text}
        </span>
        {isShown && toast.canUndo && (
          <Button variant="ghost" size="sm" onClick={toast.undo}>
            {m.editor_toast_undo()}
          </Button>
        )}
        {isShown && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={m.editor_toast_close()}
            onClick={toast.close}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  )
}
