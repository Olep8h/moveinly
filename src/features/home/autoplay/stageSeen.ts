/** Whether the stage is on the screen enough to play: half of it, or half of the screen (CSS px). */
export function isStageSeen(heights: {
  shown: number
  stage: number
  screen: number
}): boolean {
  const { shown, stage, screen } = heights
  return shown > 0 && (shown >= stage / 2 || shown >= screen / 2)
}
