import { SquareSplitHorizontal } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from '#/components/ui/context-menu'
import { useWallDivide } from '../../hooks/useWallDivide'

/** What the context menu offers for a free wall: dividing the room it stands in. */
export function WallMenuItems({ id }: { id: string }) {
  const divide = useWallDivide(id)
  if (divide.state === 'not-in-room') return null
  return (
    <>
      <ContextMenuItem
        disabled={!divide.canDivide}
        onSelect={() => divide.divide()}
      >
        <SquareSplitHorizontal />
        <span className="flex flex-col">
          {divide.label}
          {divide.reason && (
            <span className="text-muted-foreground max-w-56 text-xs text-pretty">
              {divide.reason}
            </span>
          )}
        </span>
      </ContextMenuItem>
      <ContextMenuSeparator />
    </>
  )
}
