import type { Point } from '#/domain'
import type { ImageRejection, StoredImage } from '../../underlay/imageStore'

/**
 * Measuring a known distance on the plan image: two marked points (plan millimetres),
 * and where the pointer is while the second one is being placed.
 */
export interface Calibration {
  a: Point | null
  b: Point | null
  cursor: Point | null
}

/**
 * What went wrong with the plan image: a file that was refused, or the image of an opened plan
 * that could not be read now (`not-loaded`: kept on the plan, "Try again" reads it again) or is
 * gone from this browser (`missing`: taken off the plan).
 */
export type UnderlayProblem = ImageRejection | 'not-loaded' | 'missing'

/** The plan image and its calibration. */
export interface UnderlaySlice {
  /** The image behind the plan document's `underlay`, once it has been added. */
  underlayImage: StoredImage | null
  /** Why the last image the user tried to add was refused, or why the plan's image is not shown. */
  underlayError: UnderlayProblem | null
  /** Present while the calibrate tool is active. */
  calibration: Calibration | null

  /** Adds or replaces the plan image. Resolves to false when the file was refused (see `underlayError`). */
  addUnderlayFile: (file: File) => Promise<boolean>
  removeUnderlay: () => Promise<void>
  setUnderlayOpacity: (opacity: number) => void
  setUnderlayLocked: (locked: boolean) => void
  /** Moves the plan image; ignored while it is locked. */
  moveUnderlay: (delta: Point) => void
  addCalibrationPoint: (point: Point) => void
  setCalibrationCursor: (point: Point) => void
  /** Rescales the plan image so the two marked points are `realLengthMm` apart. */
  applyCalibration: (realLengthMm: number) => boolean
  /** Sets the scale from the real width of the part of the image shown (the whole image without a crop), around its middle. A keyboard alternative to marking two points. */
  setUnderlayWidth: (widthMm: number) => boolean
  /**
   * Reads the image of an opened plan from the image store; without the file the plan forgets its
   * image (`underlayError` 'missing'); a read that fails keeps it ('not-loaded'). Never rejects.
   */
  loadUnderlayImage: () => Promise<void>
  /**
   * Shows the whole plan image (`whole`), or only the part around what is drawn (rooms and free
   * walls, with a margin: `cropAroundPlan`). False when there is no image, or it cannot be cut
   * down because nothing is drawn over it. Not part of the history, like the rest of the image.
   */
  setUnderlayWholeSheet: (whole: boolean) => boolean
  /** The browser could not draw the image: say so. The image and its placement are kept. */
  markUnderlayUnreadable: () => void
}
