// S0: the "zoom" tool: the model asks for a part of the picture and gets it enlarged (macOS sips).
// Coordinates, in the request and in the final answer, are always the full picture's pixels.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import type Anthropic from '@anthropic-ai/sdk'

/** The enlarged part's long edge: big enough to read, small enough to keep each look cheap. */
const ZOOM_EDGE = 1568
const MIN_SIDE = 64
export const MAX_ZOOMS = 6

export const zoomInput = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
})
export type Rect = z.infer<typeof zoomInput>

export const ZOOM_TOOL: Anthropic.Tool = {
  name: 'zoom',
  description:
    "Shows a rectangle of the picture enlarged, to find the flat on a busy sheet, read small labels and dimensions, and check walls, doors and windows. x and y are the top-left corner, width and height the size, all in the full picture's pixels. Use it a few times at most.",
  input_schema: {
    type: 'object',
    properties: {
      x: { type: 'integer' },
      y: { type: 'integer' },
      width: { type: 'integer' },
      height: { type: 'integer' },
    },
    required: ['x', 'y', 'width', 'height'],
    additionalProperties: false,
  },
  strict: true,
  eager_input_streaming: true,
}

export const ZOOM_NOTE = `\n\nYou have a "zoom" tool that shows any part of the picture enlarged (at most ${MAX_ZOOMS} times). Use it when the sheet holds more than the flat, or when labels, dimensions, walls or openings are small. Every coordinate in your answer is still in the full picture's pixels.`

export function clampRect(rect: Rect, width: number, height: number): Rect {
  const w = Math.min(width, Math.max(MIN_SIDE, Math.round(rect.width)))
  const h = Math.min(height, Math.max(MIN_SIDE, Math.round(rect.height)))
  const x = Math.min(width - w, Math.max(0, Math.round(rect.x)))
  const y = Math.min(height - h, Math.max(0, Math.round(rect.y)))
  return { x, y, width: w, height: h }
}

/** The part as PNG bytes, and how many times it is enlarged. */
export function zoomInto(
  picturePath: string,
  rect: Rect,
): { png: Buffer; factor: number } {
  const dir = mkdtempSync(join(tmpdir(), 'zoom-'))
  try {
    const crop = join(dir, 'crop.png')
    const out = join(dir, 'out.png')
    execFileSync(
      'sips',
      [
        '-c',
        String(rect.height),
        String(rect.width),
        '--cropOffset',
        String(rect.y),
        String(rect.x),
        picturePath,
        '--out',
        crop,
      ],
      { stdio: 'ignore' },
    )
    execFileSync('sips', ['-Z', String(ZOOM_EDGE), crop, '--out', out], {
      stdio: 'ignore',
    })
    return {
      png: readFileSync(out),
      factor: ZOOM_EDGE / Math.max(rect.width, rect.height),
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
