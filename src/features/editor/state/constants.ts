import { MAX_ITEM_SIZE, MIN_ITEM_SIZE } from '#/domain'
import type { Calibration, TapeState } from './types'

/** Initial zoom: 1 m of the plan takes 100 px. */
/** Side of a new column: a typical reinforced concrete column in a block of flats. */
export const DEFAULT_COLUMN_SIZE_MM = 300

export const DEFAULT_SCALE = 0.1
/** Fitting the plan to the view never zooms in further than this: a single small room stays a comfortable size. */
export const MAX_FIT_SCALE = 0.15
/** Share of the free view left empty around a plan fitted to it. */
export const FIT_MARGIN = 0.08
/** On a canvas at least this wide the left panel is open (see `LeftPanel`). */
export const WIDE_CANVAS_PX = 1024
/** Room the panels over the canvas take, in pixels: the catalogue, the side panels, the toolbar and the hint. */
export const PANEL_INSETS_PX = { left: 272, right: 288, top: 72, bottom: 72 }

/** A rectangle drawn with the Room tool needs sides at least this long (anything less is a stray click). */
export const MIN_ROOM_SIDE_MM = 200
/** Range for a wall length typed by the user: from a 1 cm jog to 100 m. */
export const MIN_EDGE_LENGTH_MM = 10
export const MAX_EDGE_LENGTH_MM = 100_000

/** A free wall shorter than this is a stray click, not a wall. */
export const MIN_WALL_LENGTH_MM = 100
/** Range for the thickness of a free wall: from a glass screen to a massive load-bearing wall. */
export const MIN_WALL_THICKNESS_MM = 20
export const MAX_WALL_THICKNESS_MM = 1000

/** Range for the width, depth and height of a furniture item. */
export const MIN_ITEM_SIZE_MM = MIN_ITEM_SIZE
export const MAX_ITEM_SIZE_MM = MAX_ITEM_SIZE
/** Degrees an item turns per key press, and the notch its rotate handle snaps to. */
export const ITEM_ROTATION_STEP_DEG = 15
/** Gap left between a new item and the one it would otherwise land on. */
export const ITEM_PLACEMENT_GAP_MM = 100

/** Range for the size of a door or window. */
export const MIN_OPENING_WIDTH_MM = 300
export const MAX_OPENING_WIDTH_MM = 5000
export const MIN_OPENING_HEIGHT_MM = 300

export const EMPTY_TAPE: TapeState = {
  a: null,
  b: null,
  cursor: null,
  from: null,
}

export const EMPTY_CALIBRATION: Calibration = { a: null, b: null, cursor: null }

/** How much taller than the hint line "Divide it with walls" is, px, with two lines of names. */
export const DIVIDE_GUIDE_PX = 110
