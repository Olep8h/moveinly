// Takes what a picture says about where and when it was made out of a screenshot before it is
// stored (owner, 2026-12-03): EXIF (a phone's GPS position), XMP, IPTC, comments and text chunks.
// Byte level only: the file's segments or chunks are walked and the image data is copied as it
// came, never decoded, so nothing about the picture itself changes. No dependency.

export type StrippableType = 'image/png' | 'image/jpeg' | 'image/webp'

/**
 * The same picture without its metadata, or null when the file's structure cannot be walked
 * (cut short, or not the kind `type` says). Anything after the end of the image is left out too.
 */
export function stripMetadata(
  bytes: Uint8Array,
  type: StrippableType,
): Uint8Array | null {
  if (type === 'image/jpeg') return stripJpeg(bytes)
  if (type === 'image/png') return stripPng(bytes)
  return stripWebp(bytes)
}

/** Pieces of one array joined into a new one. */
function join(pieces: Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(
    pieces.reduce((sum, piece) => sum + piece.length, 0),
  )
  let offset = 0
  for (const piece of pieces) {
    whole.set(piece, offset)
    offset += piece.length
  }
  return whole
}

// JPEG: SOI, then segments `FF <marker> <length: 2 bytes, itself included> <data>`; after a scan
// header (SOS) the entropy-coded data runs until the next `FF` that is not `FF 00` (a stuffed
// byte) or `FF D0`-`FF D7` (a restart); the file ends with EOI.

/** APP1 (Exif, XMP), APP13 (Photoshop, IPTC) and COM. */
const JPEG_DROPPED = new Set([0xe1, 0xed, 0xfe])
const SOI = 0xd8
const EOI = 0xd9
const SOS = 0xda
/** Markers that stand alone, without a length: TEM and the restarts. */
const isStandalone = (marker: number) =>
  marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)

function stripJpeg(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== SOI) return null
  const kept: Uint8Array[] = [bytes.subarray(0, 2)]
  let at = 2
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) return null
    // Fill bytes: any number of FF before a marker.
    let markerAt = at + 1
    while (markerAt < bytes.length && bytes[markerAt] === 0xff) markerAt++
    if (markerAt >= bytes.length) return null
    const marker = bytes[markerAt]
    if (marker === EOI) {
      kept.push(bytes.subarray(at, markerAt + 1))
      return join(kept)
    }
    if (marker === SOI || marker === 0x00) return null
    if (isStandalone(marker)) {
      kept.push(bytes.subarray(at, markerAt + 1))
      at = markerAt + 1
      continue
    }
    if (markerAt + 2 >= bytes.length) return null
    const length = (bytes[markerAt + 1] << 8) | bytes[markerAt + 2]
    const end = markerAt + 1 + length
    if (length < 2 || end > bytes.length) return null
    if (!JPEG_DROPPED.has(marker)) kept.push(bytes.subarray(at, end))
    at = end
    if (marker === SOS) {
      const scanEnd = endOfScan(bytes, at)
      if (scanEnd === null) return null
      kept.push(bytes.subarray(at, scanEnd))
      at = scanEnd
    }
  }
  // No EOI: the file was cut short.
  return null
}

/**
 * Where the entropy-coded data that starts at `from` ends: the FF of the next marker. FF is
 * looked for with `indexOf` (native, so a 5 MB scan costs well under a Worker's CPU limit).
 */
function endOfScan(bytes: Uint8Array, from: number): number | null {
  let at = bytes.indexOf(0xff, from)
  while (at !== -1 && at + 1 < bytes.length) {
    const next = bytes[at + 1]
    // FF FF: fill bytes before a marker; the marker walk skips them.
    if (next !== 0x00 && (next < 0xd0 || next > 0xd7)) return at
    at = bytes.indexOf(0xff, at + 2)
  }
  return null
}

// PNG: the signature, then chunks `<length: 4 bytes BE> <type: 4> <data> <CRC: 4>` up to IEND.
// Each chunk kept is copied whole, CRC included.

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const PNG_DROPPED = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'])

const fourCc = (bytes: Uint8Array, at: number) =>
  String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3])

function stripPng(bytes: Uint8Array): Uint8Array | null {
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const kept: Uint8Array[] = [bytes.subarray(0, 8)]
  let at = 8
  let first = true
  while (at + 12 <= bytes.length) {
    const length = view.getUint32(at)
    const end = at + 12 + length
    if (end > bytes.length) return null
    const type = fourCc(bytes, at + 4)
    // The image header comes first, always.
    if (first && type !== 'IHDR') return null
    first = false
    if (!PNG_DROPPED.has(type)) kept.push(bytes.subarray(at, end))
    at = end
    if (type === 'IEND') return join(kept)
  }
  return null
}

// WebP: `RIFF <size: 4 bytes LE> WEBP`, then chunks `<FourCC> <size: 4 LE> <data>`, each padded
// to an even length. An extended file (VP8X) says in its flags which chunks it has.

const WEBP_DROPPED = new Set(['EXIF', 'XMP '])
const VP8X_EXIF_FLAG = 0x08
const VP8X_XMP_FLAG = 0x04

function stripWebp(bytes: Uint8Array): Uint8Array | null {
  if (
    bytes.length < 12 ||
    fourCc(bytes, 0) !== 'RIFF' ||
    fourCc(bytes, 8) !== 'WEBP'
  )
    return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const riffEnd = 8 + view.getUint32(4, true)
  if (riffEnd > bytes.length || riffEnd < 12) return null
  const kept: Uint8Array[] = []
  let at = 12
  while (at < riffEnd) {
    if (at + 8 > riffEnd) return null
    const name = fourCc(bytes, at)
    const size = view.getUint32(at + 4, true)
    const dataEnd = at + 8 + size
    if (dataEnd > riffEnd) return null
    // The pad byte of the last chunk is sometimes missing; nothing is lost without it.
    const end = Math.min(dataEnd + (size % 2), riffEnd)
    if (name === 'VP8X' && size >= 1) {
      const chunk = bytes.slice(at, end)
      chunk[8] &= ~(VP8X_EXIF_FLAG | VP8X_XMP_FLAG)
      kept.push(chunk)
    } else if (!WEBP_DROPPED.has(name)) kept.push(bytes.subarray(at, end))
    at = end
  }
  const body = join(kept)
  const header = new Uint8Array(12)
  header.set(bytes.subarray(0, 4), 0)
  new DataView(header.buffer).setUint32(4, body.length + 4, true)
  header.set(bytes.subarray(8, 12), 8)
  return join([header, body])
}
