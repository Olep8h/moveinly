import { Copy, Lock, LockOpen, RotateCw, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useSelectionActions } from './useSelectionActions'
import type { SelectionAction } from './panelActions'
import type { LucideIcon } from 'lucide-react'

const ICONS: Record<SelectionAction, LucideIcon> = {
  duplicate: Copy,
  rotate: RotateCw,
  lock: Lock,
  delete: Trash2,
}

/**
 * Duplicate, Rotate, Lock and Delete as icons in the title line of the selection's card. Each
 * is a button named by its action, with its key in the tooltip.
 */
export function SelectionActions() {
  const actions = useSelectionActions()
  return (
    <div className="flex shrink-0 items-center">
      {actions.map((action) => {
        // Locked, the button unlocks: it shows the open lock, as the menu does.
        const Icon = action.isUnlock ? LockOpen : ICONS[action.id]
        return (
          <Button
            key={action.id}
            variant="ghost"
            size="icon-sm"
            data-testid={`selection-${action.id}`}
            className={
              action.id === 'delete'
                ? 'hover:text-destructive aria-disabled:opacity-50'
                : 'aria-disabled:opacity-50'
            }
            aria-label={action.label}
            aria-keyshortcuts={action.keys.aria}
            title={`${action.label} (${action.keys.shown})`}
            // Kept focusable: the hint line says why it does nothing.
            aria-disabled={action.isDisabled || undefined}
            onClick={action.run}
          >
            <Icon />
          </Button>
        )
      })}
    </div>
  )
}
