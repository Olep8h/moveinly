import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy, useMemo, useState } from 'react'
import { m } from '#/paraglide/messages'
import { ActionToast } from '../components/ActionToast'
import { AlignmentGuides } from '../components/AlignmentGuides'
import { CanvasStandIn } from '../components/CanvasStandIn'
import { CatalogueFinderSlot } from '../components/CatalogueFinderSlot'
import { GhostLabel } from '../components/GhostLabel'
import { ItemDistances } from '../components/ItemDistances'
import { LockBadge } from '../components/LockBadge'
import { RoomBudgetSlot } from '../components/RoomBudgetSlot'
import { SnapPulse } from '../components/SnapPulse'
import { Workspace } from '../components/Workspace'
import { useSelectedThing } from '../components/selection/useSelectedThing'
import { loadEditorCanvas } from '../canvas/loadEditorCanvas'
import { useEditor } from '../state/EditorStoreProvider'
import { ItemSheet } from './ItemSheet'
import { PhoneBottomBar } from './PhoneBottomBar'
import { PhoneHint } from './PhoneHint'
import { RoomSheet } from './RoomSheet'
import { PHONE_CLEAR_MARGIN_PX, phoneFree, sheetPlacement } from './keepClear'
import { useKeepSelectionClear } from './useKeepSelectionClear'
import { usePhoneEditing } from './usePhoneEditing'

const EditorCanvas = lazy(loadEditorCanvas)

/**
 * The plan on a phone (variant B of docs/plans/2026-12-12-mobile.md): the plan fills the screen,
 * with no drawing tools and no panels. A tap selects a piece or a room and opens its sheet; with
 * nothing selected the bar at the bottom offers "Add furniture", Undo and Redo. What is selected
 * is brought to the part of the plan its sheet leaves free.
 */
export function PhonePlanWorkspace() {
  usePhoneEditing()
  const selected = useSelectedThing()
  const canvas = useEditor((state) => state.canvasSize)
  const placement = canvas ? sheetPlacement(canvas) : 'bottom'
  const [sheetSize, setSheetSize] = useState(0)
  const free = useMemo(
    () =>
      canvas && sheetSize > 0
        ? phoneFree(canvas, { placement, size: sheetSize })
        : null,
    [canvas, placement, sheetSize],
  )
  useKeepSelectionClear(free, { margin: PHONE_CLEAR_MARGIN_PX, isPhone: true })
  return (
    <Workspace>
      <h1 className="sr-only">{m.editor_title()}</h1>
      <CanvasStandIn />
      <ClientOnly>
        <Suspense>
          <EditorCanvas />
        </Suspense>
      </ClientOnly>
      <ItemDistances />
      <AlignmentGuides />
      <LockBadge />
      <SnapPulse />
      <GhostLabel />
      <PhoneHint />
      {selected?.kind === 'item' ? (
        <ItemSheet
          key={selected.item.id}
          item={selected.item}
          placement={placement}
          onSize={setSheetSize}
        />
      ) : selected?.kind === 'room' ? (
        <RoomSheet
          key={selected.room.id}
          room={selected.room}
          placement={placement}
          onSize={setSheetSize}
        />
      ) : (
        <PhoneBottomBar />
      )}
      <ActionToast />
      <CatalogueFinderSlot />
      <RoomBudgetSlot />
    </Workspace>
  )
}
