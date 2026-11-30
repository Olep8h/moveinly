// Where on the page the chosen product's photo lands: a plan point as the screen shows it.
import { mmToPx } from '#/domain'
import type { Point, Viewport } from '#/domain'

/**
 * The page point (as `getBoundingClientRect` gives them) of a plan point: millimetres to the
 * canvas's pixels through the view, then through the Konva stage's own transform
 * (`getAbsoluteTransform().m`, a b c d e f), then by where the canvas is on the page.
 */
export function flightTarget(input: {
  point: Point
  viewport: Viewport
  stageTransform: { m: number[] }
  canvasRect: { left: number; top: number }
}): Point {
  const { x, y } = mmToPx(input.point, input.viewport)
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = input.stageTransform.m
  return {
    x: input.canvasRect.left + a * x + c * y + e,
    y: input.canvasRect.top + b * x + d * y + f,
  }
}
