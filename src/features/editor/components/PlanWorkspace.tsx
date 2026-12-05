import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { m } from '#/paraglide/messages'
import { ActionToast } from './ActionToast'
import { AlignmentGuides } from './AlignmentGuides'
import { SnapPulse } from './SnapPulse'
import { FirstRoomArea } from '../firstSuccess/FirstRoomArea'
import { CalibrationPrompt } from './CalibrationPrompt'
import { CanvasStandIn } from './CanvasStandIn'
import { CatalogueFinderSlot } from './CatalogueFinderSlot'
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

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(loadEditorCanvas)

/** The plan with everything laid over it: handles and fields on the plan, the tools, the panels. */
export function PlanWorkspace() {
  // One state for the panel and the hint, which names the panel's button when it is folded.
  const leftPanel = useLeftPanel()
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
        <Toolbar />
        <LeftPanel panel={leftPanel} />
      </div>
      <CalibrationPrompt />
      <RightPanel>
        <SelectionPanel />
      </RightPanel>
      <ViewControls />
      <Hint leftPanel={leftPanel} />
      <ActionToast />
      <CatalogueFinderSlot />
      <RoomBudgetSlot />
    </Workspace>
  )
}
