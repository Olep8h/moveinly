import { isOutdoorKind } from '#/domain'
import { m } from '#/paraglide/messages'
import { useSelectionLock } from '../hooks/useSelectionLock'
import { useEditor } from '../state/EditorStoreProvider'
import { isSelectionLocked } from '../state/locksSlice'
import { openDraft } from '../draw/openDraft'
import { TapeHint } from '../tape/TapeHint'
import { EmptyPlanHint } from './EmptyPlanHint'
import { noticeText } from './noticeText'
import { useCoarsePointer } from '../phone/useCoarsePointer'
import type { ReactNode } from 'react'
import type { LeftPanelState } from './useLeftPanel'

/**
 * One line of guidance for the current step, at the bottom of the canvas. `leftPanel` is the left
 * panel's state: the empty plan's hint names what is in sight there.
 */
export function Hint({
  leftPanel,
}: {
  leftPanel: Pick<LeftPanelState, 'tab' | 'openChoice'>
}) {
  const tool = useEditor((state) => state.tool)
  const hasRooms = useEditor((state) => state.plan.rooms.length > 0)
  const hasWalls = useEditor(
    (state) => state.plan.rooms.length > 0 || state.plan.walls.length > 0,
  )
  const selectionKind = useEditor((state) => state.selection?.kind ?? null)

  const isSelectedItemColliding = useEditor(
    (state) =>
      state.selection?.kind === 'item' &&
      state.collidingItemIds.has(state.selection.id),
  )

  const notice = useEditor((state) => state.notice)
  const isSelectionHeld = useEditor(isSelectionLocked)
  const { isHeldByHost } = useSelectionLock()
  const isHoveringWall = useEditor((state) => state.hoveredWall !== null)
  const isOutdoorSelected = useEditor((state) => {
    const room = state.plan.rooms.find(
      (entry) => entry.id === state.selectedRoomId,
    )
    return room !== undefined && isOutdoorKind(room.kind)
  })

  const isSelectedItemBlockingDoor = useEditor(
    (state) =>
      state.selection?.kind === 'item' &&
      state.doorBlockedItemIds.has(state.selection.id),
  )

  const isSelectedItemCoveringWindow = useEditor(
    (state) =>
      state.selection?.kind === 'item' &&
      state.windowBlockedItemIds.has(state.selection.id),
  )
  const isPassageSelected = useEditor(
    (state) =>
      state.selection?.kind === 'opening' &&
      state.plan.openings.find((entry) => entry.id === state.selection?.id)
        ?.type === 'passage',
  )

  const isDraftInvalid = useEditor(
    (state) => state.draftPolygon?.isInvalid === true,
  )

  const calibration = useEditor((state) => state.calibration)
  const hasOpenShape = useEditor((state) => openDraft(state) !== null)
  const hasUncalibratedImage = useEditor(
    (state) => state.plan.underlay !== undefined && !state.plan.underlay.locked,
  )

  // A finger: the same hints in words of taps, without keys and right clicks.
  const isTouch = useCoarsePointer()
  const say = (mouse: () => string, touch: () => string) =>
    isTouch ? touch() : mouse()
  const text = pickHint()

  function pickHint(): ReactNode {
    // Why the last action did nothing comes before everything else.
    const noticeHint = noticeText(notice)
    if (noticeHint !== null) return noticeHint
    if (isHoveringWall) return m.editor_hint_move_wall()
    if (isDraftInvalid) return m.editor_hint_polygon_invalid()
    if (calibration) {
      return calibration.b
        ? m.editor_hint_calibrate_length()
        : say(m.editor_hint_calibrate, m.editor_hint_calibrate_touch)
    }
    if (tool === 'tape') return <TapeHint />
    // The shape is open: it waits for its other end, or for a length.
    if (hasOpenShape && !isTouch) {
      if (tool === 'polygon') return m.draw_hint_polygon()
      return tool === 'rect' ? m.draw_hint_rect() : m.draw_hint_line()
    }
    if (tool === 'rect')
      return say(m.editor_hint_rect, m.editor_hint_rect_touch)
    if (tool === 'polygon')
      return say(m.editor_hint_polygon, m.editor_hint_polygon_touch)
    if (tool === 'wall')
      return say(m.editor_hint_wall, m.editor_hint_wall_touch)
    if (tool === 'column')
      return say(m.editor_hint_column, m.editor_hint_column_touch)
    if (tool === 'door' || tool === 'window') {
      if (!hasWalls) return m.editor_hint_opening_no_walls()
      return tool === 'door'
        ? say(m.editor_hint_door, m.editor_hint_door_touch)
        : say(m.editor_hint_window, m.editor_hint_window_touch)
    }
    if (isSelectionHeld)
      return isHeldByHost
        ? m.editor_locked_by_host()
        : say(
            m.editor_hint_locked_selected,
            m.editor_hint_locked_selected_touch,
          )
    if (selectionKind === 'room')
      return isOutdoorSelected
        ? m.editor_hint_outdoor_selected()
        : say(m.editor_hint_selected, m.editor_hint_selected_touch)
    if (selectionKind === 'wall') return m.editor_hint_wall_selected()
    if (selectionKind === 'structure')
      return say(
        m.editor_hint_structure_selected,
        m.editor_hint_structure_selected_touch,
      )
    if (selectionKind === 'opening')
      return isPassageSelected
        ? say(
            m.editor_hint_passage_selected,
            m.editor_hint_passage_selected_touch,
          )
        : say(
            m.editor_hint_opening_selected,
            m.editor_hint_opening_selected_touch,
          )
    if (selectionKind === 'item') {
      if (isSelectedItemColliding) return m.editor_hint_item_colliding()
      if (isSelectedItemBlockingDoor) return m.editor_hint_item_blocks_door()
      return isSelectedItemCoveringWindow
        ? m.editor_hint_item_covers_window()
        : say(m.editor_hint_item_selected, m.editor_hint_item_selected_touch)
    }
    // An image that has just been added is unlocked; calibrating locks it.
    if (hasUncalibratedImage && !hasRooms) return m.editor_hint_underlay_new()
    if (!hasRooms) return <EmptyPlanHint leftPanel={leftPanel} />
    return null
  }

  return (
    // Always mounted: a live region that appears together with its text is often not announced.
    <p
      role="status"
      hidden={text === null}
      // Between the zoom bar and the right edge on a plan narrower than 1024 px (finding 7 of the
      // mobile audit: the width left beside both panels was negative there, a column one word wide).
      className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 max-w-[min(36rem,calc(100%-38rem))] -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm text-pretty shadow-sm @max-[64rem]/workspace:right-4 @max-[64rem]/workspace:left-auto @max-[64rem]/workspace:max-w-[calc(100%-20rem)] @max-[64rem]/workspace:translate-x-0"
    >
      {text}
    </p>
  )
}
