import { isOutdoorKind } from '#/domain'
import { m } from '#/paraglide/messages'
import { useSelectionLock } from '../hooks/useSelectionLock'
import { useEditor } from '../state/EditorStoreProvider'
import { isSelectionLocked } from '../state/locksSlice'
import { EmptyPlanHint } from './EmptyPlanHint'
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
  const hasUncalibratedImage = useEditor(
    (state) => state.plan.underlay !== undefined && !state.plan.underlay.locked,
  )

  const text = pickHint()

  function pickHint(): ReactNode {
    // Why the last action did nothing comes before everything else.
    if (notice === 'opening-in-the-way')
      return m.editor_notice_opening_in_the_way()
    if (notice === 'corner-has-opening')
      return m.editor_notice_corner_has_opening()
    if (notice === 'no-room-for-opening')
      return m.editor_notice_no_room_for_opening()
    if (notice === 'side-has-opening') return m.editor_notice_side_has_opening()
    if (notice === 'no-room-for-copy') return m.editor_notice_no_room_for_copy()
    if (notice === 'room-divided') return m.editor_notice_room_divided()
    if (notice === 'wall-stops-short') return m.editor_notice_wall_stops_short()
    if (notice === 'nothing-under') return m.editor_notice_nothing_under()
    if (notice === 'locked') return m.editor_notice_locked()
    if (notice === 'no-wall-there') return m.editor_notice_no_wall_there()
    if (notice === 'size-from-product')
      return m.editor_notice_size_from_product()
    if (notice === 'product-size-applied')
      return m.editor_notice_product_size_applied()
    if (notice === 'no-catalogue-kind')
      return m.editor_notice_no_catalogue_kind()
    if (notice === 'product-not-placed')
      return m.editor_notice_product_not_placed()
    if (notice === 'choice-not-last') return m.editor_notice_choice_not_last()
    if (isHoveringWall) return m.editor_hint_move_wall()
    if (isDraftInvalid) return m.editor_hint_polygon_invalid()
    if (calibration) {
      return calibration.b
        ? m.editor_hint_calibrate_length()
        : m.editor_hint_calibrate()
    }
    if (tool === 'rect') return m.editor_hint_rect()
    if (tool === 'polygon') return m.editor_hint_polygon()
    if (tool === 'wall') return m.editor_hint_wall()
    if (tool === 'column') return m.editor_hint_column()
    if (tool === 'door' || tool === 'window') {
      if (!hasWalls) return m.editor_hint_opening_no_walls()
      return tool === 'door' ? m.editor_hint_door() : m.editor_hint_window()
    }
    if (isSelectionHeld)
      return isHeldByHost
        ? m.editor_locked_by_host()
        : m.editor_hint_locked_selected()
    if (selectionKind === 'room')
      return isOutdoorSelected
        ? m.editor_hint_outdoor_selected()
        : m.editor_hint_selected()
    if (selectionKind === 'wall') return m.editor_hint_wall_selected()
    if (selectionKind === 'structure') return m.editor_hint_structure_selected()
    if (selectionKind === 'opening')
      return isPassageSelected
        ? m.editor_hint_passage_selected()
        : m.editor_hint_opening_selected()
    if (selectionKind === 'item') {
      if (isSelectedItemColliding) return m.editor_hint_item_colliding()
      if (isSelectedItemBlockingDoor) return m.editor_hint_item_blocks_door()
      return isSelectedItemCoveringWindow
        ? m.editor_hint_item_covers_window()
        : m.editor_hint_item_selected()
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
      className="bg-card text-muted-foreground pointer-events-none absolute bottom-4 left-1/2 max-w-[min(36rem,calc(100%-38rem))] text-pretty -translate-x-1/2 rounded-2xl border px-4 py-1.5 text-center text-sm shadow-sm"
    >
      {text}
    </p>
  )
}
