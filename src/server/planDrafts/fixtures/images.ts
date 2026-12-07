// The first bytes of made-up pictures (no picture data): enough for `imageSizeOf`.

const bytes = (...values: number[]) => Uint8Array.from(values)
const u32be = (n: number) => [
  n >>> 24,
  (n >>> 16) & 255,
  (n >>> 8) & 255,
  n & 255,
]
const u16be = (n: number) => [n >>> 8, n & 255]
const u24le = (n: number) => [n & 255, (n >>> 8) & 255, n >>> 16]

export const pngHead = (width: number, height: number) =>
  bytes(
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    0x49,
    0x48,
    0x44,
    0x52,
    ...u32be(width),
    ...u32be(height),
    8,
    6,
    0,
    0,
    0,
  )

/** A JPEG with an APP0 segment, then a baseline frame header. */
export const jpegHead = (width: number, height: number) =>
  bytes(
    0xff,
    0xd8,
    0xff,
    0xe0,
    0,
    16,
    0x4a,
    0x46,
    0x49,
    0x46,
    0,
    1,
    1,
    0,
    0,
    1,
    0,
    1,
    0,
    0,
    0xff,
    0xc0,
    0,
    17,
    8,
    ...u16be(height),
    ...u16be(width),
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
  )

/** An extended WebP header (VP8X). */
export const webpHead = (width: number, height: number) =>
  bytes(
    0x52,
    0x49,
    0x46,
    0x46,
    0,
    0,
    0,
    0,
    0x57,
    0x45,
    0x42,
    0x50,
    0x56,
    0x50,
    0x38,
    0x58,
    10,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    ...u24le(width - 1),
    ...u24le(height - 1),
  )

/** A lossy WebP header (VP8). */
export const webpLossyHead = (width: number, height: number) =>
  bytes(
    0x52,
    0x49,
    0x46,
    0x46,
    0,
    0,
    0,
    0,
    0x57,
    0x45,
    0x42,
    0x50,
    0x56,
    0x50,
    0x38,
    0x20,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0x9d,
    0x01,
    0x2a,
    width & 255,
    width >>> 8,
    height & 255,
    height >>> 8,
  )

/** A lossless WebP header (VP8L). */
export const webpLosslessHead = (width: number, height: number) => {
  const w = width - 1
  const h = height - 1
  return bytes(
    0x52,
    0x49,
    0x46,
    0x46,
    0,
    0,
    0,
    0,
    0x57,
    0x45,
    0x42,
    0x50,
    0x56,
    0x50,
    0x38,
    0x4c,
    0,
    0,
    0,
    0,
    0x2f,
    w & 255,
    ((w >>> 8) & 0x3f) | ((h & 3) << 6),
    (h >>> 2) & 255,
    (h >>> 10) & 0x0f,
  )
}

/** Bytes as base64, padded with zeros to `length` bytes so they look like a whole file. */
export function base64Of(head: Uint8Array, length = head.length): string {
  const all = new Uint8Array(Math.max(length, head.length))
  all.set(head)
  let binary = ''
  for (const byte of all) binary += String.fromCharCode(byte)
  return btoa(binary)
}
