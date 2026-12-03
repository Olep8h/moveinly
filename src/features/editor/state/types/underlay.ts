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
  /** Sets the scale from the real width of the whole image. A keyboard alternative to marking two points. */
  setUnderlayWidth: (widthMm: number) => boolean
  /**
   * Reads the image of an opened plan from the image store; without the file the plan forgets its
   * image (`underlayError` 'missing'); a read that fails keeps it ('not-loaded'). Never rejects.
   */
  loadUnderlayImage: () => Promise<void>
  /** The browser could not draw the image: say so. The image and its placement are kept. */
  markUnderlayUnreadable: () => void
}
