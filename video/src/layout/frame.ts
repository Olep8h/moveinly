// The frame (1080 x 1920, 30 fps) and where things go in it. TikTok and Reels lay their own
// buttons and captions over the bottom fifth and the right edge: no text goes there.

export const FRAME = { width: 1080, height: 1920 } as const

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Where text may stand: not in the bottom 20 % nor the right 12 %, and clear of the top bar. */
export const SAFE: Box = {
  x: 64,
  y: 150,
  width: Math.floor(FRAME.width * 0.88) - 64,
  height: Math.floor(FRAME.height * 0.8) - 150,
}

/** The caption of a scene: the top of the safe area. */
export const CAPTION: Box = {
  x: SAFE.x,
  y: 190,
  width: SAFE.width,
  height: 300,
}

/** The plan, under the caption: its dimension lines need about 60 px on the top and the left. */
export const PLAN_ZONE: Box = {
  x: 136,
  y: 610,
  width: SAFE.x + SAFE.width - 136 - 20,
  height: 880,
}

/** True when a box lies within another. */
export function isInside(inner: Box, outer: Box): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  )
}

/**
 * Where the plan fades out under the caption (frame pixels): a plan seen close up runs to the top
 * of the frame, and the caption must stay on a clean ground.
 */
export const PLAN_FADE = { from: 400, to: 500 } as const
