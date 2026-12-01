import { Copy, Lock, LockOpen, RotateCw, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipKey,
  TooltipProvider,
  TooltipTrigger,
} from '#/components/ui/tooltip'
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
 * is a button named by its action, with its name and key in a tooltip that opens on hover and
 * on keyboard focus.
 */
export function SelectionActions() {
  const actions = useSelectionActions()
  return (
    <TooltipProvider>
      <div className="flex shrink-0 items-center">
        {actions.map((action) => {
          // Locked, the button unlocks: it shows the open lock, as the menu does.
          const Icon = action.isUnlock ? LockOpen : ICONS[action.id]
          return (
            <Tooltip key={action.id}>
              <TooltipTrigger asChild>
                <Button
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
                  // Kept focusable: the hint line says why it does nothing.
                  aria-disabled={action.isDisabled || undefined}
                  onClick={action.run}
                >
                  <Icon />
                </Button>
              </TooltipTrigger>
              <TooltipContent data-testid={`selection-${action.id}-tooltip`}>
                {action.label}
                <TooltipKey>{action.keys.shown}</TooltipKey>
              </TooltipContent>
            </Tooltip>
          )
        })}
      </div>
    </TooltipProvider>
  )
}
