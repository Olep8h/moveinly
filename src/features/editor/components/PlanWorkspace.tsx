import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy, useRef } from 'react'
import { m } from '#/paraglide/messages'
import { ActionToast } from './ActionToast'
import { AlignmentGuides } from './AlignmentGuides'
import { SnapPulse } from './SnapPulse'
import { FirstRoomArea } from '../firstSuccess/FirstRoomArea'
import { CalibrationPrompt } from './CalibrationPrompt'
import { CanvasStandIn } from './CanvasStandIn'
import { CatalogueFinderSlot } from './CatalogueFinderSlot'
import { DivideGuide } from '../divide/DivideGuide'
import { DimensionOverlay } from './DimensionOverlay'
import { GhostLabel } from './GhostLabel'
import { Hint } from './Hint'
import { ItemDistances } from './ItemDistances'
import { ItemOverlay } from './ItemOverlay'
import { LeftPanel } from './LeftPanel'
import { LockBadge } from './LockBadge'
import { OpeningOverlay } from './OpeningOverlay'
import { RightPanel } from './RightPanel'
import { loadEditorCanvas } from '../canvas/loadEditorCanvas'
import { RoomBudgetSlot } from './RoomBudgetSlot'
import { SelectionPanel } from './SelectionPanel'
import { Toolbar } from './Toolbar'
import { VertexOverlay } from './VertexOverlay'
import { ViewControls } from './ViewControls'
import { WallOverlay } from './WallOverlay'
import { Workspace } from './Workspace'
import { useLeftPanel } from './useLeftPanel'
import { useRightPanel } from './useRightPanel'
import { useTabletPanels } from './useTabletPanels'
import { CatchLabel } from '../draw/CatchLabel'
import { LengthEntry } from '../draw/LengthEntry'
import { TapeOverlay } from '../tape/TapeOverlay'
import { EditorTour } from '../tour/EditorTour'
import { isDividingFlat } from '../divide/isDividingFlat'
import { useEditor } from '../state/EditorStoreProvider'
import { useSelectedThing } from './selection/useSelectedThing'
import { useKeepSelectionClear } from '../phone/useKeepSelectionClear'

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(loadEditorCanvas)

/** The plan with everything laid over it: handles and fields on the plan, the tools, the panels. */
export function PlanWorkspace() {
  // One state for the panel and the hint, which names the panel's button when it is folded.
  const leftPanel = useLeftPanel()
  const rightPanel = useRightPanel()
  const isSelected = useSelectedThing() !== null
  const isDividing = useEditor(isDividingFlat)
  const isTouring = useEditor((state) => state.tourStep !== null)
  const isTypingLength = useEditor((state) => state.lengthEntry !== null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  // A tablet: one panel at a time, and the selected piece kept clear of them (answer 11).
  const free = useTabletPanels({
    left: leftPanel,
    right: rightPanel,
    isRightShown: rightPanel.isOpen && isSelected,
    toolbarRef,
  })
  useKeepSelectionClear(free)
  return (
    <Workspace>
      <h1 className="sr-only">{m.editor_title()}</h1>
      {/* The plan's picture until the canvas below has loaded and drawn (A1). */}
      <CanvasStandIn />
      <ClientOnly>
        <Suspense>
          <EditorCanvas />
        </Suspense>
      </ClientOnly>
      <DimensionOverlay />
      <VertexOverlay />
      <WallOverlay />
      <OpeningOverlay />
      <ItemDistances />
      <AlignmentGuides />
      <TapeOverlay />
      {/* One of the two beside the pointer: the field covers the label's place. */}
      {isTypingLength ? <LengthEntry /> : <CatchLabel />}
      <FirstRoomArea />
      <ItemOverlay />
      <LockBadge />
      {/* Over the selection's frame and handles, so the wall's pulse is seen (A3). */}
      <SnapPulse />
      <GhostLabel />
      {/* The toolbar and the left panel under it, in one column: when the toolbar wraps onto a
          second row (a narrow window), the panel moves down with it. The column itself lets
          the pointer through to the plan. */}
      <div className="pointer-events-none absolute top-4 bottom-20 left-4 flex max-w-[calc(100%-19rem)] flex-col items-start gap-3">
        <div ref={toolbarRef} className="max-w-full">
          <Toolbar />
        </div>
        <LeftPanel panel={leftPanel} />
      </div>
      <CalibrationPrompt />
      <RightPanel panel={rightPanel}>
        <SelectionPanel />
      </RightPanel>
      <ViewControls />
      {/* One voice at a time: during the tour, or while the flat is being divided, only that speaks. */}
      {isTouring ? (
        <EditorTour />
      ) : isDividing ? (
        <DivideGuide />
      ) : (
        <Hint leftPanel={leftPanel} />
      )}
      <ActionToast />
      <CatalogueFinderSlot />
      <RoomBudgetSlot />
    </Workspace>
  )
}
