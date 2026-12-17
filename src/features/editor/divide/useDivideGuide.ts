import { useEffect } from 'react'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { isDividingFlat } from './isDividingFlat'
import { divideChecklist, isDivided } from './divideChecklist'
import { LAYOUT_ROOM_NAMES } from './layoutNames'
import type { LayoutRoom } from '#/domain'

/**
 * "Divide it with walls" over a flat's box: the rooms its layout implies, naming the selected
 * room after one of them, and the wall tool. Null while it is not open. It closes by "Done" or
 * with the first piece of furniture, and waits while there is no room (the box undone).
 */
export function useDivideGuide() {
  const store = useEditorStore()
  const guide = useEditor((state) => state.divideGuide)
  const rooms = useEditor((state) => state.plan.rooms)
  const hasItems = useEditor((state) => state.plan.items.length > 0)
  const isShown = useEditor(isDividingFlat)
  const selectedId = useEditor((state) => state.selectedRoomId)
  /** A wall that would divide the room if it were carried to its walls. */
  const shortWallId = useEditor((state) =>
    state.selection?.kind === 'wall' &&
    state.divideStateOf(state.selection.id) === 'extend'
      ? state.selection.id
      : null,
  )
  const isDrawing = useEditor((state) => state.tool === 'wall')

  useEffect(() => {
    if (guide !== null && hasItems) store.getState().setDivideGuide(null)
  }, [store, guide, hasItems])

  // The box as it came: the tool that divides it is in hand.
  useEffect(() => {
    if (isShown && store.getState().plan.rooms.length === 1)
      store.getState().setTool('wall')
    // Only as the panel opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShown])

  if (!isShown || guide === null) return null
  const names = Object.fromEntries(
    Object.entries(LAYOUT_ROOM_NAMES).map(([room, name]) => [room, name()]),
  ) as Record<LayoutRoom, string>
  const list = divideChecklist(
    guide.layout,
    names,
    rooms.map((room) => room.name),
  )
  const selected = rooms.find((room) => room.id === selectedId) ?? null
  const isAll = guide.layout !== 'other' && isDivided(list)
  return {
    list,
    isDrawing,
    isAll,
    canName: selected !== null,
    /** Says it in place of the notice, which sends to the wall's own panel. */
    canExtend: shortWallId !== null,
    text: isAll
      ? m.divide_all()
      : shortWallId !== null
        ? m.divide_short()
        : isDrawing || rooms.length === 1
          ? m.divide_draw()
          : selected !== null
            ? m.divide_name({ room: selected.name || m.divide_unnamed() })
            : m.divide_select(),
    name: (name: string) => {
      if (selected !== null) store.getState().renameRoom(selected.id, name)
    },
    extend: () => {
      if (shortWallId === null) return
      const { roomsCreated, splitRoomAtWall } = store.getState()
      splitRoomAtWall(
        shortWallId,
        m.editor_room_default_name({ number: roomsCreated + 1 }),
      )
      focusEditorCanvas()
    },
    drawWall: () => {
      store.getState().setTool('wall')
      focusEditorCanvas()
    },
    close: () => {
      if (store.getState().tool === 'wall') store.getState().setTool('select')
      store.getState().setDivideGuide(null)
      focusEditorCanvas()
    },
  }
}
