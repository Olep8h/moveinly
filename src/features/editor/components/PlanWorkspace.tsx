import { ClientOnly } from '@tanstack/react-router'
import { Suspense, lazy } from 'react'
import { ProductDialog } from '#/features/products/components/ProductDialog'
import { ShoppingListDialog } from '#/features/products/components/ShoppingListDialog'
import { ShoppingPanel } from '#/features/products/components/ShoppingPanel'
import { m } from '#/paraglide/messages'
import { ActionToast } from './ActionToast'
import { AlignmentGuides } from './AlignmentGuides'
import { CalibrationPrompt } from './CalibrationPrompt'
import { CatalogueFinderSlot } from './CatalogueFinderSlot'
import { CataloguePanel } from './CataloguePanel'
import { DimensionOverlay } from './DimensionOverlay'
import { GhostLabel } from './GhostLabel'
import { Hint } from './Hint'
import { ItemDistances } from './ItemDistances'
import { ItemOverlay } from './ItemOverlay'
import { ItemsPanel } from './ItemsPanel'
import { LockBadge } from './LockBadge'
import { OpeningOverlay } from './OpeningOverlay'
import { RoomsPanel } from './RoomsPanel'
import { SelectionPanel } from './SelectionPanel'
import { StructureLock } from './StructureLock'
import { Toolbar } from './Toolbar'
import { UnderlayPanel } from './UnderlayPanel'
import { VertexOverlay } from './VertexOverlay'
import { ViewControls } from './ViewControls'
import { WallOverlay } from './WallOverlay'
import { Workspace } from './Workspace'

// Konva needs a real <canvas>, so the canvas is loaded and rendered in the browser only.
const EditorCanvas = lazy(() => import('../canvas/EditorCanvas'))

/** The plan with everything laid over it: handles and fields on the plan, the tools, the panels. */
export function PlanWorkspace() {
  return (
    <Workspace>
      <h1 className="sr-only">{m.editor_title()}</h1>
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
      <ItemOverlay />
      <LockBadge />
      <GhostLabel />
      {/* The toolbar and the furniture under it, in one column: when the toolbar wraps onto a
          second row (a narrow window), the furniture moves down with it. The column itself lets
          the pointer through to the plan. */}
      <div className="pointer-events-none absolute top-4 bottom-20 left-4 flex max-w-[calc(100%-19rem)] flex-col items-start gap-3">
        <Toolbar />
        <CataloguePanel />
      </div>
      <CalibrationPrompt />
      <aside
        data-wheel-scroll
        className="absolute top-4 right-4 flex max-h-[calc(100%-6rem)] w-64 flex-col gap-2 overflow-y-auto"
      >
        <SelectionPanel />
        <ShoppingPanel />
        <RoomsPanel />
        <StructureLock />
        <ItemsPanel />
        <UnderlayPanel />
      </aside>
      <ViewControls />
      <Hint />
      <ActionToast />
      <CatalogueFinderSlot />
      <ShoppingListDialog />
      <ProductDialog />
    </Workspace>
  )
}
