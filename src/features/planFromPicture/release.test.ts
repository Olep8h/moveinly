import { describe, expect, it } from 'vitest'
import { DeviceLimitError, chooseErrorOf, releasePicture } from './release'
import type { SourcePicture } from './flow'

describe('letting go of pictures', () => {
  it('says the device is the limit only when a canvas was refused', () => {
    expect(chooseErrorOf(new DeviceLimitError())).toBe('device')
    expect(chooseErrorOf(new Error('broken'))).toBe('unreadable')
  })
  it('closes a bitmap, empties a canvas', () => {
    let closed = 0
    const bitmap = {
      width: 10,
      height: 10,
      close: () => void closed++,
    } as unknown as ImageBitmap
    releasePicture({ image: bitmap } as SourcePicture)
    expect(closed).toBe(1)
    const canvas = { width: 300, height: 200 } as HTMLCanvasElement
    releasePicture({ image: canvas } as SourcePicture)
    expect([canvas.width, canvas.height]).toEqual([0, 0])
  })
})
