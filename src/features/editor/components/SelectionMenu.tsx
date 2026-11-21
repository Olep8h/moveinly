import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  DoorOpen,
  FlipHorizontal2,
  FlipVertical2,
  Merge,
  Palette,
  RotateCw,
  ShoppingCart,
  SquareSplitHorizontal,
  Trash2,
} from 'lucide-react'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from '#/components/ui/context-menu'
import { mergeableNeighbours } from '#/domain'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { ITEM_COLORS } from '../items/palette'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { DELETE_LABEL, deletableKind } from './selectionKind'
import type { DoorKind } from '../state/editorStore'

const DOOR_KINDS: ReadonlyArray<readonly [DoorKind, () => string]> = [
  ['swing', m.editor_door_kind_swing],
  ['sliding', m.editor_door_kind_sliding],
  ['pocket', m.editor_door_kind_pocket],
  ['passage', m.editor_door_kind_passage],
]

/**
 * What the context menu of the canvas offers for the selection: the same actions as the
 * properties panel and the shortcuts, one right click (or Shift+F10) away.
 */
export function SelectionMenu() {
  const selection = useEditor((state) => state.selection)
  const kind = useEditor(deletableKind)
  const itemColor = useEditor((state) =>
    state.selection?.kind === 'item'
      ? state.plan.items.find((item) => item.id === state.selection?.id)?.color
      : undefined,
  )
  const duplicateItem = useEditor((state) => state.duplicateItem)
  const openProductEditor = useEditor((state) => state.openProductEditor)
  const itemProductId = useEditor((state) =>
    state.selection?.kind === 'item'
      ? state.plan.items.find((item) => item.id === state.selection?.id)
          ?.productId
      : undefined,
  )
  const rotateItem = useEditor((state) => state.rotateItem)
  const setItemColor = useEditor((state) => state.setItemColor)
  const flipDoor = useEditor((state) => state.flipDoor)
  const setDoorKind = useEditor((state) => state.setDoorKind)
  const standItemOn = useEditor((state) => state.standItemOn)
  const setItemSize = useEditor((state) => state.setItemSize)
  const isItemRaised = useEditor(
    (state) =>
      state.selection?.kind === 'item' &&
      (state.plan.items.find((item) => item.id === state.selection?.id)
        ?.elevation ?? 0) > 0,
  )
  const doorKind = useEditor((state): DoorKind | null => {
    const opening =
      state.selection?.kind === 'opening'
        ? state.plan.openings.find((entry) => entry.id === state.selection?.id)
        : undefined
    if (!opening || opening.type === 'window') return null
    return opening.type === 'passage' ? 'passage' : opening.operation
  })
  const duplicateStructure = useEditor((state) => state.duplicateStructure)
  const duplicateOpening = useEditor((state) => state.duplicateOpening)
  const store = useEditorStore()
  /** A quarter turn clockwise. */
  const turnStructure = (structureId: string) => {
    const state = store.getState()
    const column = state.plan.structures.find(
      (entry) => entry.id === structureId,
    )
    if (column) state.setStructureRotation(structureId, column.rotation + 90)
  }
  const deleteSelection = useEditor((state) => state.deleteSelection)
  const plan = useEditor((state) => state.plan)
  const mergeRooms = useEditor((state) => state.mergeRooms)
  const splitRoomAtWall = useEditor((state) => state.splitRoomAtWall)
  const canSplit = useEditor(
    (state) =>
      state.selection?.kind === 'wall' &&
      state.canSplitRoomAt(state.selection.id),
  )
  const newRoomName = useEditor((state) =>
    m.editor_room_default_name({ number: state.roomsCreated + 1 }),
  )

  if (!selection || !kind) return null
  const { id } = selection

  return (
    <ContextMenuContent
      aria-label={m.editor_menu_label()}
      // When the menu closes, the focus goes back to the plan a moment later. If the menu has been
      // opened again by then (a quick second right click), that late focus would land outside the
      // new menu and close it at once: give the focus back only when no menu is open.
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        if (!document.querySelector('[data-slot="context-menu-content"]'))
          focusEditorCanvas()
      }}
    >
      {kind === 'item' && (
        <>
          <ContextMenuItem onSelect={() => duplicateItem(id)}>
            <Copy />
            {m.editor_item_duplicate()}
            <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => rotateItem(id, 90)}>
            <RotateCw />
            {m.editor_item_rotate_90()}
            <ContextMenuShortcut>Shift+E</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem
            onSelect={() =>
              openProductEditor(
                itemProductId === undefined
                  ? { itemId: id }
                  : { productId: itemProductId },
              )
            }
          >
            <ShoppingCart />
            {m.editor_item_product()}
            <ContextMenuShortcut>B</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <Palette />
              {m.editor_item_color()}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <ContextMenuRadioGroup
                value={itemColor}
                onValueChange={(color) => setItemColor(id, color)}
              >
                {ITEM_COLORS.map((color) => (
                  <ContextMenuRadioItem key={color.value} value={color.value}>
                    <span
                      className="size-4 rounded-full border"
                      style={{ backgroundColor: color.value }}
                      aria-hidden="true"
                    />
                    {color.label()}
                  </ContextMenuRadioItem>
                ))}
              </ContextMenuRadioGroup>
            </ContextMenuSubContent>
          </ContextMenuSub>
          <ContextMenuItem onSelect={() => standItemOn(id)}>
            <ArrowUpToLine />
            {m.editor_item_stand_on()}
          </ContextMenuItem>
          {isItemRaised && (
            <ContextMenuItem onSelect={() => setItemSize(id, { elevation: 0 })}>
              <ArrowDownToLine />
              {m.editor_item_to_floor()}
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
        </>
      )}
      {kind === 'structure' && (
        <>
          <ContextMenuItem onSelect={() => duplicateStructure(id)}>
            <Copy />
            {m.editor_item_duplicate()}
            <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => turnStructure(id)}>
            <RotateCw />
            {m.editor_item_rotate_90()}
            <ContextMenuShortcut>Shift+E</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuSeparator />
        </>
      )}
      {kind === 'room' &&
        mergeableNeighbours(plan, id).map((neighbour) => {
          const other = plan.rooms.find(
            (entry) => entry.id === neighbour.roomId,
          )
          return (
            <ContextMenuItem
              key={neighbour.roomId}
              onSelect={() =>
                mergeRooms(id, neighbour.pointId, neighbour.roomId)
              }
            >
              <Merge />
              {m.editor_room_merge({
                name:
                  other && other.name !== ''
                    ? other.name
                    : m.editor_room_unnamed(),
              })}
            </ContextMenuItem>
          )
        })}
      {kind === 'room' && mergeableNeighbours(plan, id).length > 0 && (
        <ContextMenuSeparator />
      )}
      {kind === 'wall' && canSplit && (
        <>
          <ContextMenuItem onSelect={() => splitRoomAtWall(id, newRoomName)}>
            <SquareSplitHorizontal />
            {m.editor_wall_split_room()}
          </ContextMenuItem>
          <ContextMenuSeparator />
        </>
      )}
      {(kind === 'door' || kind === 'window' || kind === 'passage') && (
        <ContextMenuItem onSelect={() => duplicateOpening(id)}>
          <Copy />
          {m.editor_item_duplicate()}
          <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
        </ContextMenuItem>
      )}
      {kind === 'window' && <ContextMenuSeparator />}
      {(kind === 'door' || kind === 'passage') && (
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
      <ContextMenuItem variant="destructive" onSelect={deleteSelection}>
        <Trash2 />
        {DELETE_LABEL[kind]()}
        <ContextMenuShortcut>Del</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  )
}
