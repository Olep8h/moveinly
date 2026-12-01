import { Copy, DoorOpen, FlipHorizontal2, FlipVertical2 } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useSelectionLock } from '../../hooks/useSelectionLock'
import { useEditor } from '../../state/EditorStoreProvider'
import type { DoorKind } from '../../state/editorStore'

const DOOR_KINDS: ReadonlyArray<readonly [DoorKind, () => string]> = [
  ['swing', m.editor_door_kind_swing],
  ['sliding', m.editor_door_kind_sliding],
  ['pocket', m.editor_door_kind_pocket],
  ['passage', m.editor_door_kind_passage],
]

/** What the context menu offers for a door, a window or a passage. */
export function OpeningMenuItems(props: {
  id: string
  kind: 'door' | 'window' | 'passage'
}) {
  const { id, kind } = props
  const duplicateOpening = useEditor((state) => state.duplicateOpening)
  // In a held wall a copy has nowhere to go: as the panel's Duplicate.
  const { isInHeldWall } = useSelectionLock()
  const flipDoor = useEditor((state) => state.flipDoor)
  const setDoorKind = useEditor((state) => state.setDoorKind)
  const doorKind = useEditor((state): DoorKind | null => {
    const opening = state.plan.openings.find((entry) => entry.id === id)
    if (!opening || opening.type === 'window') return null
    return opening.type === 'passage' ? 'passage' : opening.operation
  })

  return (
    <>
      <ContextMenuItem
        disabled={isInHeldWall}
        onSelect={() => duplicateOpening(id)}
      >
        <Copy />
        {m.editor_item_duplicate()}
        <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
      </ContextMenuItem>
      {kind === 'window' && <ContextMenuSeparator />}
      {kind !== 'window' && (
        <ContextMenuSub>
          <ContextMenuSubTrigger>
            <DoorOpen />
            {m.editor_field_door_kind()}
          </ContextMenuSubTrigger>
          <ContextMenuSubContent>
            <ContextMenuRadioGroup
              value={doorKind ?? undefined}
              onValueChange={(value) => setDoorKind(id, value as DoorKind)}
            >
              {DOOR_KINDS.map(([value, label]) => (
                <ContextMenuRadioItem key={value} value={value}>
                  {label()}
                </ContextMenuRadioItem>
              ))}
            </ContextMenuRadioGroup>
          </ContextMenuSubContent>
        </ContextMenuSub>
      )}
      {kind === 'passage' && <ContextMenuSeparator />}
      {kind === 'door' && (
        <>
          <ContextMenuItem onSelect={() => flipDoor(id, 'hinge')}>
            <FlipHorizontal2 />
            {doorKind === 'swing'
              ? m.editor_door_flip_hinge()
              : m.editor_door_flip_slide()}
            <ContextMenuShortcut>H</ContextMenuShortcut>
          </ContextMenuItem>
          {doorKind !== 'pocket' && (
            <ContextMenuItem onSelect={() => flipDoor(id, 'swing')}>
              <FlipVertical2 />
              {doorKind === 'swing'
                ? m.editor_door_flip_swing()
                : m.editor_door_flip_face()}
              <ContextMenuShortcut>F</ContextMenuShortcut>
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
        </>
      )}
    </>
  )
}
