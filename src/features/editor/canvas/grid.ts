// View logic for the canvas grid and the scale bar. Pure functions: millimetres and a scale in, numbers out.

/** Grid steps in millimetres, from fine to coarse: 1 cm, 5 cm, 10 cm, 50 cm, 1 m, 5 m, 10 m. */
const GRID_STEPS = [10, 50, 100, 500, 1000, 5000, 10000] as const
const MIN_GRID_SPACING_PX = 10

/** Scale bar lengths in millimetres (1-2-5 series from 1 cm to 50 m). */
const SCALE_BAR_LENGTHS = [
  10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000,
] as const
const MAX_SCALE_BAR_PX = 120

export interface GridSteps {
  /** Distance between thin lines, mm. */
  minor: number
  /** Distance between emphasised lines, mm. Always a multiple of `minor`. */
  major: number
}

/** The next "round" step above a minor one: 10 cm, 1 m, 10 m, 100 m. */
function majorStepFor(minor: number): number {
  const powerOfTen = 10 ** Math.floor(Math.log10(minor))
  return minor === powerOfTen ? minor * 10 : powerOfTen * 10
}

/** Picks the finest grid whose lines stay readable at the given scale (pixels per millimetre). */
export function pickGridSteps(scale: number): GridSteps {
  const coarsest = GRID_STEPS[GRID_STEPS.length - 1]
  const minor =
    GRID_STEPS.find((step) => step * scale >= MIN_GRID_SPACING_PX) ?? coarsest
  return { minor, major: majorStepFor(minor) }
}

/** Multiples of `step` within [min, max], both ends included. */
export function gridLinePositions(
  min: number,
  max: number,
  step: number,
): number[] {
  if (!(step > 0) || !(max >= min)) return []
  const positions: number[] = []
  const first = Math.ceil(min / step)
  const last = Math.floor(max / step)
  for (let index = first; index <= last; index++) {
    // Adding 0 turns -0 into 0.
    positions.push(index * step + 0)
  }
  return positions
}

export interface ScaleBar {
  lengthMm: number
  lengthPx: number
}

/** The longest round length that fits the scale bar at the given scale (pixels per millimetre). */
export function pickScaleBar(scale: number): ScaleBar {
  const fitting = SCALE_BAR_LENGTHS.filter(
    (length) => length * scale <= MAX_SCALE_BAR_PX,
  )
  const lengthMm =
    fitting.length > 0 ? fitting[fitting.length - 1] : SCALE_BAR_LENGTHS[0]
  return { lengthMm, lengthPx: lengthMm * scale }
}
