// The sheet read from a picture as the project's plan image. Pure.
import { DEFAULT_UNDERLAY_OPACITY, cropAroundPlan } from '#/domain'
import type { PlanDocument, Underlay } from '#/domain'
import type { Size } from './tiles'

/**
 * The size an image of unknown scale is first shown at, as the editor places a new plan image
 * when it has no view to fit it to (`UNDERLAY_FALLBACK_SIZE_MM`): a first guess, set right by
 * "Set scale".
 */
export const GUESS_SIZE_MM = 10_000

/**
 * At the draft's scale the sheet's pixels are the draft's millimetres from the origin, so it sits
 * at 0, 0; under a draft it is locked, so it never moves away from the rooms, and cut down to the
 * draft's rooms with a margin (`cropAroundPlan`), so the booklet's title, tables and logo stay out
 * of the editor (the whole sheet is one switch away there). Without a known scale ("I'll draw it
 * myself" before calibrating) it starts as any new plan image does: a guess, unlocked, whole, to be
 * calibrated in the editor.
 */
export function sheetUnderlay(
  imageId: string,
  sheet: Size,
  scale: number | 'guess',
  draft: PlanDocument | null,
): Underlay {
  const mmPerPixel =
    scale === 'guess'
      ? GUESS_SIZE_MM / Math.max(sheet.width, sheet.height)
      : scale
  const underlay: Underlay = {
    imageId,
    x: 0,
    y: 0,
    mmPerPixel,
    opacity: DEFAULT_UNDERLAY_OPACITY,
    locked: draft !== null,
  }
  // A draft's millimetres match the sheet only at its own scale.
  const crop =
    draft && scale !== 'guess' ? cropAroundPlan(draft, underlay, sheet) : null
  return crop ? { ...underlay, crop } : underlay
}
