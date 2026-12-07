/**
 * The editor store's types, one file per slice (the slices are assembled in `editorStore.ts`).
 * Everything is re-exported here, so `./types` stays the one place to import from.
 */
import type { StoreApi } from 'zustand/vanilla'
import type { AlignSlice } from './align'
import type { CatalogueSlice } from './catalogue'
import type { HistorySlice } from './history'
import type { ItemsSlice } from './items'
import type { LocksSlice } from './locks'
import type { OpeningsSlice } from './openings'
import type { PlanDraftSlice } from './planDraft'
import type { ProductsSlice } from './products'
import type { RoomBudgetSlice } from './roomBudget'
import type { RoomsSlice } from './rooms'
import type { StructuresSlice } from './structures'
import type { ToolsSlice } from './tools'
import type { UnderlaySlice } from './underlay'
import type { ViewSlice } from './view'
import type { WallsSlice } from './walls'

export type { AlignCommand, AlignSlice } from './align'
export type { CatalogueGhost, CatalogueSlice, EditorToast } from './catalogue'
export type { HistorySlice } from './history'
export type { ItemTemplate, ItemsSlice } from './items'
export type { LocksSlice } from './locks'
export type { DoorKind, DraftOpening, OpeningsSlice } from './openings'
export type { PlanDraftSlice } from './planDraft'
export type {
  ProductEditorTarget,
  ProductInput,
  ProductsSlice,
} from './products'
export type { RoomBudgetSlice, RoomSetRefusal } from './roomBudget'
export type { DraftPolygon, DraftRect, RoomsSlice } from './rooms'
export type { StructuresSlice } from './structures'
export type { Notice, Selection, Tool, ToolsSlice } from './tools'
export type { Calibration, UnderlayProblem, UnderlaySlice } from './underlay'
export type { CanvasSize, ViewSlice } from './view'
export type { DivideState, DraftWall, WallsSlice } from './walls'

export type EditorState = HistorySlice &
  ViewSlice &
  ToolsSlice &
  RoomsSlice &
  WallsSlice &
  StructuresSlice &
  OpeningsSlice &
  ItemsSlice &
  ProductsSlice &
  LocksSlice &
  AlignSlice &
  CatalogueSlice &
  RoomBudgetSlice &
  PlanDraftSlice &
  UnderlaySlice

/** What every slice gets to read and change the whole editor state. */
export type SetState = StoreApi<EditorState>['setState']
export type GetState = StoreApi<EditorState>['getState']
