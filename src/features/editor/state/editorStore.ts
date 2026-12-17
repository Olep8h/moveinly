import { createStore } from 'zustand/vanilla'
import {
  violatesLocks,
  collidingItemIds,
  createEmptyPlan,
  doorBlockingItemIds,
  windowBlockingItemIds,
} from '#/domain'
import { createMemoryImageStore } from '../underlay/imageStore'
import { createAlignSlice } from './alignSlice'
import { createCatalogueSlice } from './catalogueSlice'
import { createDrawSlice } from './drawSlice'
import { createHistory } from './history'
import { createHistorySlice } from './historySlice'
import { createItemsSlice } from './itemsSlice'
import { createLocksSlice } from './locksSlice'
import { createOpeningsSlice } from './openingsSlice'
import { createPlanDraftSlice } from './planDraftSlice'
import { createProductsSlice } from './productsSlice'
import { createRoomBudgetSlice } from './roomBudgetSlice'
import { differOnlyInUnderlay, keptSelection, sameIds } from './planEdits'
import { createRoomsSlice } from './roomsSlice'
import { createStructuresSlice } from './structuresSlice'
import { createTapeSlice } from './tapeSlice'
import { createToolsSlice } from './toolsSlice'
import { createTourSlice } from './tourSlice'
import { createUnderlaySlice } from './underlaySlice'
import { createViewSlice } from './viewSlice'
import { createWallsSlice } from './wallsSlice'
import type { PlanDocument } from '#/domain'
import type { UnderlayImageStore } from '../underlay/imageStore'
import type { EditorState, SetState } from './types'

export {
  DEFAULT_SCALE,
  ITEM_ROTATION_STEP_DEG,
  MAX_EDGE_LENGTH_MM,
  MAX_ITEM_SIZE_MM,
  MAX_OPENING_WIDTH_MM,
  MAX_WALL_THICKNESS_MM,
  MIN_EDGE_LENGTH_MM,
  MIN_ITEM_SIZE_MM,
  MIN_OPENING_HEIGHT_MM,
  MIN_OPENING_WIDTH_MM,
  MIN_ROOM_SIDE_MM,
  MIN_WALL_LENGTH_MM,
  MIN_WALL_THICKNESS_MM,
} from './constants'
export type {
  Calibration,
  CanvasSize,
  DoorKind,
  DraftOpening,
  DraftPolygon,
  DraftRect,
  DraftWall,
  EditorState,
  ItemTemplate,
  Notice,
  ProductEditorTarget,
  ProductInput,
  Selection,
  Tool,
} from './types'

/**
 * The change, with a panel closed when it loses what it is open for: "Find in catalogue" when its
 * item goes off the plan, "Furnish within a budget" when its room does (deleted, or gone by undo).
 * A panel never stays open for nothing. The ghosts go with the panels: the one under the pointer
 * when neither is open, the set's when the room's panel is closed, and the set's ghost of an item
 * that is gone.
 */
function withPanelsOf(
  before: EditorState,
  next: Partial<EditorState>,
): Partial<EditorState> {
  const finder =
    next.catalogueFinder === undefined
      ? before.catalogueFinder
      : next.catalogueFinder
  const roomBudget =
    next.roomBudget === undefined ? before.roomBudget : next.roomBudget
  const ghost =
    next.catalogueGhost === undefined
      ? before.catalogueGhost
      : next.catalogueGhost
  const ghosts = next.proposalGhosts ?? before.proposalGhosts
  const plan = next.plan ?? before.plan
  const isFinderGone =
    finder !== null && !plan.items.some((item) => item.id === finder.itemId)
  const isRoomGone =
    roomBudget !== null &&
    !plan.rooms.some((room) => room.id === roomBudget.roomId)
  const isFinderOpen = finder !== null && !isFinderGone
  const isRoomBudgetOpen = roomBudget !== null && !isRoomGone
  const isGhostLeft = ghost !== null && !isFinderOpen && !isRoomBudgetOpen
  const keptGhosts = isRoomBudgetOpen
    ? ghosts.filter((entry) =>
        plan.items.some((item) => item.id === entry.itemId),
      )
    : []
  const areGhostsChanged = keptGhosts.length !== ghosts.length
  if (!isFinderGone && !isRoomGone && !isGhostLeft && !areGhostsChanged)
    return next
  return {
    ...next,
    ...(isFinderGone ? { catalogueFinder: null } : {}),
    ...(isRoomGone ? { roomBudget: null } : {}),
    ...(isGhostLeft ? { catalogueGhost: null } : {}),
    ...(areGhostsChanged ? { proposalGhosts: keptGhosts } : {}),
  }
}

/** One store per open editor, so nothing is shared between server requests or editor instances. */
export function createEditorStore(
  options: {
    images?: UnderlayImageStore
    /** The plan to open; an empty one when absent. */
    plan?: PlanDocument
  } = {},
) {
  const images = options.images ?? createMemoryImageStore()
  const history = createHistory<PlanDocument>()
  /** Set while undo or redo puts a plan back, so that the step is not recorded as a new change. */
  let isRestoring = false

  const store = createStore<EditorState>()((rawSet, get) => {
    /**
     * Every change the editor makes goes through here. One that would move, reshape or remove
     * something locked is not made, whatever action it came from: the user is told why instead.
     */
    const set: SetState = (partial) => {
      const before = get()
      const next = typeof partial === 'function' ? partial(before) : partial
      if (
        next.plan !== undefined &&
        next.plan !== before.plan &&
        !isRestoring &&
        violatesLocks(before.plan, next.plan)
      ) {
        rawSet({ notice: 'locked' })
        return
      }
      rawSet(withPanelsOf(before, next))
    }
    /** Puts back a plan from the history. The plan image stays as it is now. */
    const restore = (snapshot: PlanDocument | undefined) => {
      if (snapshot === undefined) return
      isRestoring = true
      try {
        set((state) => {
          const { underlay: _then, ...rest } = snapshot
          const plan: PlanDocument = state.plan.underlay
            ? { ...rest, underlay: state.plan.underlay }
            : rest
          return {
            plan,
            ...keptSelection(plan, state.selection),
            draftRect: null,
            draftPolygon: null,
            draftWall: null,
            draftOpening: null,
            notice: null,
            canUndo: history.canUndo,
            canRedo: history.canRedo,
          }
        })
      } finally {
        isRestoring = false
      }
    }

    return {
      ...createHistorySlice(
        set,
        get,
        history,
        restore,
        options.plan ?? createEmptyPlan(),
      ),
      ...createViewSlice(set),
      ...createToolsSlice(set, get),
      ...createRoomsSlice(set, get, options.plan?.rooms.length ?? 0),
      ...createWallsSlice(set, get),
      ...createStructuresSlice(set, get),
      ...createOpeningsSlice(set, get),
      ...createItemsSlice(set, get),
      ...createProductsSlice(set, get),
      ...createLocksSlice(set, get),
      ...createAlignSlice(set, get),
      ...createCatalogueSlice(set, get),
      ...createRoomBudgetSlice(set, get),
      ...createPlanDraftSlice(set, get),
      ...createTapeSlice(set, get),
      ...createDrawSlice(set, get),
      ...createTourSlice(set),
      ...createUnderlaySlice(set, get, images),
    }
  })

  // An opened plan is checked at once: what is in the way must not wait for the first change to show.
  store.setState({
    collidingItemIds: collidingItemIds(store.getState().plan),
    doorBlockedItemIds: doorBlockingItemIds(store.getState().plan),
    windowBlockedItemIds: windowBlockingItemIds(store.getState().plan),
  })

  // Whatever changed the plan, the list of items that are in the way follows it.
  store.subscribe((state, previous) => {
    // The wall under the pointer was worked out for the plan and the view as they were: after
    // a zoom, a pan, an undo or a delete it is found again when the pointer next moves.
    if (
      state.hoveredWall !== null &&
      state.hoveredWall === previous.hoveredWall &&
      (state.plan !== previous.plan || state.viewport !== previous.viewport)
    )
      store.setState({ hoveredWall: null })
    if (state.plan === previous.plan) return
    if (!isRestoring && !differOnlyInUnderlay(state.plan, previous.plan)) {
      history.record(previous.plan)
      if (!state.canUndo || state.canRedo)
        store.setState({ canUndo: true, canRedo: false })
    }
    const colliding = collidingItemIds(state.plan)
    if (!sameIds(colliding, state.collidingItemIds))
      store.setState({ collidingItemIds: colliding })
    const blocking = doorBlockingItemIds(state.plan)
    if (!sameIds(blocking, state.doorBlockedItemIds))
      store.setState({ doorBlockedItemIds: blocking })
    const covering = windowBlockingItemIds(state.plan)
    if (!sameIds(covering, state.windowBlockedItemIds))
      store.setState({ windowBlockedItemIds: covering })
    // A notice explains a refusal; once the plan has changed it is out of date.
    if (state.notice !== null && state.notice === previous.notice)
      store.setState({ notice: null })
    // So is a message about the last choice, and its "Undo" with it.
    if (state.toast !== null && state.toast === previous.toast)
      store.setState({ toast: null })
  })
  return store
}

export type EditorStore = ReturnType<typeof createEditorStore>
