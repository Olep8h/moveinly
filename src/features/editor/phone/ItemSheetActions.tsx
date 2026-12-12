import { Copy, Move, RotateCw, Trash2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useItemSheetActions } from './useItemSheetActions'
import type { Item } from '#/domain'
import type { LucideIcon } from 'lucide-react'

const ICONS: Record<'rotate' | 'move' | 'duplicate' | 'delete', LucideIcon> = {
  rotate: RotateCw,
  move: Move,
  duplicate: Copy,
  delete: Trash2,
}

/** The item sheet's four actions, one row of large buttons; a locked piece says why three do nothing. */
export function ItemSheetActions(props: { item: Item; onMove: () => void }) {
  const actions = useItemSheetActions(props.item, props.onMove)
  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <div className="grid grid-cols-4 gap-1">
        {actions.list.map((action) => {
          const Icon = ICONS[action.id]
          return (
            <Button
              key={action.id}
              variant="ghost"
              data-testid={`item-sheet-${action.id}`}
              className="h-auto min-h-11 flex-col gap-1 px-1 py-2 text-xs font-normal whitespace-normal aria-disabled:opacity-50"
              aria-disabled={action.isDisabled || undefined}
              onClick={action.run}
            >
              <Icon
                className={
                  action.id === 'delete' ? 'text-destructive size-5' : 'size-5'
                }
              />
              {action.label}
            </Button>
          )
        })}
      </div>
      {actions.isLocked && (
        <p className="text-muted-foreground text-sm text-pretty">
          {m.editor_phone_locked()}
        </p>
      )}
    </div>
  )
}
