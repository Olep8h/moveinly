import { SquareSplitHorizontal } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'

/** What the context menu offers for a free wall: dividing the room it runs across. */
export function WallMenuItems({ id }: { id: string }) {
  const splitRoomAtWall = useEditor((state) => state.splitRoomAtWall)
  const canSplit = useEditor((state) => state.canSplitRoomAt(id))
  const newRoomName = useEditor((state) =>
    m.editor_room_default_name({ number: state.roomsCreated + 1 }),
  )
  if (!canSplit) return null
  return (
    <>
      <ContextMenuItem onSelect={() => splitRoomAtWall(id, newRoomName)}>
        <SquareSplitHorizontal />
        {m.editor_wall_split_room()}
      </ContextMenuItem>
      <ContextMenuSeparator />
    </>
  )
}
