import { useMemo } from 'react'
import { Stage } from 'react-konva'
import { getLocale } from '#/paraglide/runtime'
import { usePlanLabels } from '../phone/usePlanLabels'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { GhostLayer } from './GhostLayer'
import { GridLayer } from './GridLayer'
import { RoomsLayer } from './RoomsLayer'
import { UnderlayLayer } from './UnderlayLayer'
import { registerPlanStage } from './stageScreen'

/** What is drawn on the canvas: the plan image, the grid, and the plan itself with what is selected or being drawn. */
export function PlanStage() {
  const store = useEditorStore()
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)
  const selectedRoomId = useEditor((state) => state.selectedRoomId)
  const draftRect = useEditor((state) => state.draftRect)
  const draftPolygon = useEditor((state) => state.draftPolygon)
  const draftWall = useEditor((state) => state.draftWall)
  const draftOpening = useEditor((state) => state.draftOpening)
  const collidingItemIds = useEditor((state) => state.collidingItemIds)
  const doorBlockedItemIds = useEditor((state) => state.doorBlockedItemIds)
  const windowBlockedItemIds = useEditor((state) => state.windowBlockedItemIds)
  // A side pointed at in the panel, or the wall under the pointer on the plan.
  const highlightedEdge = useEditor(
    (state) => state.highlightedEdge ?? state.hoveredWall,
  )
  const selection = useEditor((state) => state.selection)
  const calibration = useEditor((state) => state.calibration)
  const underlayImage = useEditor((state) => state.underlayImage)
  const ghost = useEditor((state) => state.catalogueGhost)
  const proposalGhosts = useEditor((state) => state.proposalGhosts)
  // The product in hand takes its place's faint ghost of the set.
  const setGhosts = useMemo(
    () =>
      ghost === null
        ? proposalGhosts
        : proposalGhosts.filter((entry) => entry.itemId !== ghost.itemId),
    [ghost, proposalGhosts],
  )
  const activeGhosts = useMemo(() => (ghost ? [ghost] : []), [ghost])
  const phoneLabels = usePlanLabels()
  /** The id of the selected thing when it is of this kind. */
  const selectedOf = (kind: NonNullable<typeof selection>['kind']) =>
    selection?.kind === kind ? selection.id : null

  if (!canvasSize) return null
  return (
    <Stage
      ref={registerPlanStage}
      width={canvasSize.width}
      height={canvasSize.height}
    >
      {plan.underlay && underlayImage && (
        <UnderlayLayer
          underlay={plan.underlay}
          image={underlayImage}
          viewport={viewport}
          onUnreadable={() => store.getState().markUnderlayUnreadable()}
        />
      )}
      <GridLayer viewport={viewport} size={canvasSize} />
      <RoomsLayer
        plan={plan}
        viewport={viewport}
        selectedRoomId={selectedRoomId}
        selectedWallId={selectedOf('wall')}
        draftWall={draftWall}
        selectedOpeningId={selectedOf('opening')}
        draftOpening={draftOpening}
        selectedItemId={selectedOf('item')}
        selectedStructureId={selectedOf('structure')}
        highlightedEdge={highlightedEdge}
        collidingItemIds={collidingItemIds}
        doorBlockedItemIds={doorBlockedItemIds}
        windowBlockedItemIds={windowBlockedItemIds}
        draftRect={draftRect}
        draftPolygon={draftPolygon}
        calibration={calibration}
        hasUnderlay={plan.underlay !== undefined && underlayImage !== null}
        locale={getLocale()}
        phoneLabels={phoneLabels}
      />
      <GhostLayer
        plan={plan}
        ghosts={setGhosts}
        tone="set"
        viewport={viewport}
      />
      <GhostLayer
        plan={plan}
        ghosts={activeGhosts}
        tone="active"
        viewport={viewport}
      />
    </Stage>
  )
}
