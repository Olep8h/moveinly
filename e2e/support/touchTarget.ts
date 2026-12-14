import type { Locator } from '@playwright/test'

/**
 * Whether a finger can hit `target` anywhere within a 44 x 44 px square around its middle (the
 * touch rule in `src/styles.css`, mobile audit, finding 16): the middle and the square's four
 * sides, each just inside, all reach the target or something inside it. The target must be in
 * sight, with nothing over it.
 */
export function hasTouchArea(target: Locator): Promise<boolean> {
  return target.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    const reach = 21
    const points = [
      [x, y],
      [x - reach, y],
      [x + reach, y],
      [x, y - reach],
      [x, y + reach],
    ]
    return points.every(([px, py]) => {
      const hit = document.elementFromPoint(px, py)
      return hit !== null && (hit === element || element.contains(hit))
    })
  })
}
