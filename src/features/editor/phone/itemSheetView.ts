// The plain parts of a phone's item sheet (`ItemSheet`): the size line and the moves its arrows make.
import { formatLength } from '#/domain'
import type { Item, Point } from '#/domain'

/** The two steps of the sheet's arrows (answer 3): 1 cm and 10 cm, in millimetres. */
export const MOVE_STEPS = [10, 100] as const
export type MoveStep = (typeof MOVE_STEPS)[number]

export type MoveDirection = 'left' | 'right' | 'up' | 'down'

const UNIT: Record<MoveDirection, Point> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
}

/** How far an arrow moves a piece on the plan (Y grows down, as on screen). */
export function moveDelta(direction: MoveDirection, step: MoveStep): Point {
  const unit = UNIT[direction]
  return { x: unit.x * step, y: unit.y * step }
}

/** "220 × 95 × 80 cm": width, depth and height, as the sheet's second line reads. */
export function sizeLine(
  item: Pick<Item, 'width' | 'depth' | 'height'>,
  locale: string,
): string {
  const cm = (mm: number) => formatLength(mm, { unit: 'cm', locale })
  return `${cm(item.width)} × ${cm(item.depth)} × ${cm(item.height)} cm`
}

/** A step as its arrows name it: "1 cm", "10 cm". */
export function stepText(step: MoveStep, locale: string): string {
  return formatLength(step, { unit: 'cm', locale, withUnit: true })
}
