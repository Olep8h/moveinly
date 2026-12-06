// S0: the sheet cut beforehand into the whole view and four enlarged quarters, all sent in one request
// (what a browser could do with a canvas, so the Worker never touches the picture). macOS sips.
// Coordinates in the answer are always the whole picture's pixels.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Rect } from './zoom'

/** Each quarter is this share of the side, so neighbours overlap by a tenth of the sheet. */
const SHARE = 0.55
/** The model's own limits for one picture: the long edge and the area. */
const MAX_EDGE = 2576
const MAX_PIXELS = 3_750_000
/** Stage 3's cap on enlarging a quarter; stage 4 checks a small sheet without it (`Infinity`). */
export const DEFAULT_MAX_FACTOR = 3

const NAMES = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

export function tileRects(width: number, height: number): Rect[] {
  const w = Math.round(width * SHARE)
  const h = Math.round(height * SHARE)
  return [
    { x: 0, y: 0, width: w, height: h },
    { x: width - w, y: 0, width: w, height: h },
    { x: 0, y: height - h, width: w, height: h },
    { x: width - w, y: height - h, width: w, height: h },
  ]
}

export function tileScale(rect: Rect, maxFactor = DEFAULT_MAX_FACTOR): number {
  return Math.max(
    1,
    Math.min(
      maxFactor,
      MAX_EDGE / Math.max(rect.width, rect.height),
      Math.sqrt(MAX_PIXELS / (rect.width * rect.height)) * 0.999,
    ),
  )
}

export interface Tile {
  name: string
  rect: Rect
  factor: number
  png: Buffer
}

export function cutTiles(
  picturePath: string,
  width: number,
  height: number,
  maxFactor = DEFAULT_MAX_FACTOR,
): Tile[] {
  const dir = mkdtempSync(join(tmpdir(), 'tiles-'))
  try {
    return tileRects(width, height).map((rect, i) => {
      const crop = join(dir, `crop${i}.png`)
      const out = join(dir, `out${i}.png`)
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
      const factor = tileScale(rect, maxFactor)
      execFileSync(
        'sips',
        [
          '-z',
          String(Math.floor(rect.height * factor)),
          String(Math.floor(rect.width * factor)),
          crop,
          '--out',
          out,
        ],
        { stdio: 'ignore' },
      )
      return { name: NAMES[i] ?? '', rect, factor, png: readFileSync(out) }
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export const TILES_NOTE =
  "\n\nPicture 1 is the whole sheet. Pictures 2 to 5 are its four quarters enlarged (they overlap a little), to read small labels and dimensions and to see walls, doors and windows; each says where it lies on picture 1. Every coordinate in your answer is in picture 1's pixels."
