import { describe, expect, it } from 'vitest'
import { imageSizeOf, imageSizeOfBase64 } from './imageSize'
import {
  base64Of,
  jpegHead,
  pngHead,
  webpHead,
  webpLosslessHead,
  webpLossyHead,
} from './fixtures/images'

describe('imageSizeOf', () => {
  it.each([
    ['PNG', pngHead(2576, 1800), 'image/png'],
    ['JPEG', jpegHead(2576, 1800), 'image/jpeg'],
    ['WebP (VP8X)', webpHead(2576, 1800), 'image/webp'],
    ['WebP (VP8)', webpLossyHead(2576, 1800), 'image/webp'],
    ['WebP (VP8L)', webpLosslessHead(2576, 1800), 'image/webp'],
  ])('reads the size of a %s', (_name, head, type) => {
    expect(imageSizeOf(head)).toEqual({ type, width: 2576, height: 1800 })
  })

  it('refuses anything else, and a start too short to say', () => {
    expect(imageSizeOf(new TextEncoder().encode('GIF89a......'))).toBeNull()
    expect(imageSizeOf(pngHead(10, 10).slice(0, 20))).toBeNull()
    expect(imageSizeOf(new Uint8Array())).toBeNull()
    expect(imageSizeOf(pngHead(0, 10))).toBeNull()
  })

  it('refuses a JPEG whose segments do not lead to a frame', () => {
    const broken = jpegHead(10, 10)
    broken[20] = 0x00
    expect(imageSizeOf(broken)).toBeNull()
  })
})

describe('imageSizeOfBase64', () => {
  it('decodes only the start of the picture', () => {
    expect(imageSizeOfBase64(base64Of(jpegHead(1200, 900), 200_000))).toEqual({
      type: 'image/jpeg',
      width: 1200,
      height: 900,
    })
  })

  it('refuses text that is not base64', () => {
    expect(imageSizeOfBase64('not base64 at all!')).toBeNull()
  })
})
