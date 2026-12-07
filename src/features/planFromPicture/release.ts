// Memory on phones (iOS keeps a few hundred MB for all canvases of a page): canvases are emptied
// once drawn from, decoded pictures closed once nothing needs them, and a canvas the device will
// not make says so instead of "unreadable".
import type { ChooseError, SourcePicture } from './flow'

/** The device would not make a canvas this large, or encode it. */
export class DeviceLimitError extends Error {
  constructor() {
    super('canvas too large for this device')
    this.name = 'DeviceLimitError'
  }
}

/** What the person is told when opening or preparing a picture failed. */
export const chooseErrorOf = (error: unknown): ChooseError =>
  error instanceof DeviceLimitError ? 'device' : 'unreadable'

/** Empties a canvas: its pixels are given back at once, not when it is collected. */
export function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0
  canvas.height = 0
}

/** Lets go of a decoded picture: a bitmap is closed, a drawn PDF page emptied. */
export function releasePicture(picture: SourcePicture): void {
  if ('close' in picture.image) picture.image.close()
  else releaseCanvas(picture.image)
}
