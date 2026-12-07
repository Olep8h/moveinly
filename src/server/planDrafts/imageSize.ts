// A tile's type and size in pixels from its first bytes, without decoding the picture: PNG's
// IHDR, WebP's VP8 / VP8L / VP8X header, JPEG's first frame header (SOFn). The size says how
// much larger a quarter is shown, and that the whole sheet is as large as the request says.
import type { TileMediaType } from './limits'

export interface ImageSize {
  type: TileMediaType
  width: number
  height: number
}

/** Base64 characters decoded to find a JPEG's frame header (48 KB of bytes). */
export const SIZE_PREFIX_CHARS = 64 * 1024

/** The type and size of a picture given as base64, or null when its start is not one we take. */
export function imageSizeOfBase64(data: string): ImageSize | null {
  const prefix = data.slice(0, SIZE_PREFIX_CHARS - (SIZE_PREFIX_CHARS % 4))
  let binary: string
  try {
    binary = atob(prefix)
  } catch {
    return null
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return imageSizeOf(bytes)
}

export function imageSizeOf(bytes: Uint8Array): ImageSize | null {
  const at = (i: number) => bytes[i] ?? 0
  const starts = (...signature: number[]) =>
    bytes.length >= signature.length &&
    signature.every((byte, i) => bytes[i] === byte)
  const u32be = (i: number) =>
    ((at(i) << 24) | (at(i + 1) << 16) | (at(i + 2) << 8) | at(i + 3)) >>> 0
  const u16be = (i: number) => (at(i) << 8) | at(i + 1)
  const u16le = (i: number) => at(i) | (at(i + 1) << 8)
  const u24le = (i: number) => at(i) | (at(i + 1) << 8) | (at(i + 2) << 16)
  const size = (type: TileMediaType, width: number, height: number) =>
    width > 0 && height > 0 ? { type, width, height } : null

  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) {
    if (bytes.length < 24) return null
    return size('image/png', u32be(16), u32be(20))
  }
  if (
    starts(0x52, 0x49, 0x46, 0x46) &&
    String.fromCharCode(at(8), at(9), at(10), at(11)) === 'WEBP'
  ) {
    const chunk = String.fromCharCode(at(12), at(13), at(14), at(15))
    if (chunk === 'VP8L' ? bytes.length < 25 : bytes.length < 30) return null
    if (chunk === 'VP8 ')
      return size('image/webp', u16le(26) & 0x3fff, u16le(28) & 0x3fff)
    if (chunk === 'VP8L' && at(20) === 0x2f)
      return size(
        'image/webp',
        1 + (((at(22) & 0x3f) << 8) | at(21)),
        1 + (((at(24) & 0x0f) << 10) | (at(23) << 2) | ((at(22) & 0xc0) >> 6)),
      )
    if (chunk === 'VP8X')
      return size('image/webp', 1 + u24le(24), 1 + u24le(27))
    return null
  }
  if (starts(0xff, 0xd8)) {
    let i = 2
    while (i + 9 < bytes.length) {
      if (at(i) !== 0xff) return null
      const marker = at(i + 1)
      // Fill bytes before a marker.
      if (marker === 0xff) {
        i++
        continue
      }
      const isFrame =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc
      if (isFrame) return size('image/jpeg', u16be(i + 7), u16be(i + 5))
      i += 2 + u16be(i + 2)
    }
    return null
  }
  return null
}
