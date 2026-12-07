// The browser's part of preparing a picture: decoding a chosen file, drawing it turned and
// cropped, and cutting the tiles to send. Browser only (canvas); the math is in `prepare.ts` and
// `tiles.ts`.
import { toBase64 } from './base64'
import { preparedFrame, turnTransform } from './prepare'
import { DeviceLimitError, releaseCanvas } from './release'
import { JPEG_QUALITIES, fitsRequest } from './requestLimits'
import { sourceRectOf, tilePlan } from './tiles'
import type { PrepareState, SheetPicture, SourcePicture } from './flow'
import type { StartBody, TileBody } from './remote'

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new DeviceLimitError()
  // A transparent PNG would turn black in a JPEG: plans are drawn on paper.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  return { canvas, context }
}

async function jpegOf(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  )
  // A canvas past the device's limits encodes to nothing.
  if (!blob) throw new DeviceLimitError()
  return new Uint8Array(await blob.arrayBuffer())
}

/** Decodes a picture file. Rejects when the browser cannot read it. */
export async function decodePicture(file: File): Promise<SourcePicture> {
  const image = await createImageBitmap(file)
  return {
    name: file.name,
    bytes: file.size,
    width: image.width,
    height: image.height,
    image,
  }
}

/** The picture as prepared: turned, cropped, at most `MAX_PREPARED_*` large. */
export function drawPrepared(state: PrepareState): HTMLCanvasElement {
  const { picture, turns, crop } = state
  const frame = preparedFrame(picture, turns, crop)
  const { canvas, context } = canvasOf(frame.size.width, frame.size.height)
  context.scale(frame.scale, frame.scale)
  context.translate(-frame.crop.x, -frame.crop.y)
  context.transform(...turnTransform(picture, turns))
  context.drawImage(picture.image, 0, 0)
  return canvas
}

/**
 * The tiles to send and the whole sheet as it is sent (kept for the draft's preview and as the
 * plan image). Each tile is drawn from the prepared picture, so the quarters are as sharp as the
 * picture allows.
 */
export async function cutTiles(
  prepared: HTMLCanvasElement,
  name: string,
): Promise<{ body: StartBody; sheet: Omit<SheetPicture, 'url'> }> {
  const size = { width: prepared.width, height: prepared.height }
  const { sheet, tiles } = tilePlan(size)
  const canvases = tiles.map((tile) => {
    const source = sourceRectOf(tile.rect, sheet, size)
    const { canvas, context } = canvasOf(tile.width, tile.height)
    context.drawImage(
      prepared,
      source.x,
      source.y,
      source.width,
      source.height,
      0,
      0,
      tile.width,
      tile.height,
    )
    return canvas
  })
  let bodies: TileBody[] = []
  let whole: Uint8Array | null = null
  // A step lower in quality until the tiles fit what the server takes (the last is sent anyway:
  // the server then says "too large", and nothing is counted).
  for (const quality of JPEG_QUALITIES) {
    bodies = []
    for (const [i, tile] of tiles.entries()) {
      const jpeg = await jpegOf(canvases[i], quality)
      if (tile.role === 'whole') whole = jpeg
      bodies.push({
        role: tile.role,
        mediaType: 'image/jpeg',
        data: toBase64(jpeg),
        ...tile.rect,
      })
    }
    if (fitsRequest(bodies.map((body) => body.data.length))) break
  }
  canvases.forEach(releaseCanvas)
  if (!whole) throw new Error('no whole sheet')
  return {
    body: { tiles: bodies, ...sheet },
    sheet: {
      name,
      ...sheet,
      data: whole.slice().buffer,
      type: 'image/jpeg',
    },
  }
}

/** Reads the first bytes of a file, to tell what it is. */
export async function headOf(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, 1024).arrayBuffer())
}
