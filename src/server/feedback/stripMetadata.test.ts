import { crc32 } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { stripMetadata } from './stripMetadata'
import { TINY_JPEG_BASE64 } from './stripMetadata.fixture'

const bytes = (...parts: Array<ArrayLike<number> | string>): Uint8Array => {
  const arrays = parts.map((part) =>
    typeof part === 'string'
      ? new TextEncoder().encode(part)
      : Uint8Array.from(part),
  )
  const whole = new Uint8Array(arrays.reduce((sum, a) => sum + a.length, 0))
  let offset = 0
  for (const array of arrays) {
    whole.set(array, offset)
    offset += array.length
  }
  return whole
}

const contains = (haystack: Uint8Array, needle: ArrayLike<number> | string) => {
  const target =
    typeof needle === 'string' ? new TextEncoder().encode(needle) : needle
  outer: for (let i = 0; i + target.length <= haystack.length; i++) {
    for (let j = 0; j < target.length; j++)
      if (haystack[i + j] !== target[j]) continue outer
    return true
  }
  return false
}

describe('stripMetadata: JPEG', () => {
  const jpeg = Uint8Array.from(Buffer.from(TINY_JPEG_BASE64, 'base64'))
  // The fixture: SOI, APP0 (18 bytes), Exif APP1 (78), Photoshop APP13 (58), then the image.
  const soiAndApp0 = jpeg.subarray(0, 20)
  const image = jpeg.subarray(156)

  const segment = (marker: number, payload: ArrayLike<number> | string) => {
    const data = bytes(payload)
    const length = data.length + 2
    return bytes([0xff, marker, length >> 8, length & 0xff], data)
  }
  /** Exif with a GPS IFD: 50° 5' N, 14° 25' E. */
  const gpsExif = segment(
    0xe1,
    bytes(
      'Exif\0\0',
      // TIFF header, big-endian, IFD0 at 8: one entry, the GPS IFD pointer (0x8825) to 26.
      [0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08],
      [0x00, 0x01, 0x88, 0x25, 0x00, 0x04, 0x00, 0x00, 0x00, 0x01],
      [0x00, 0x00, 0x00, 0x1a, 0x00, 0x00, 0x00, 0x00],
      // GPS IFD: GPSLatitudeRef "N", GPSLongitudeRef "E".
      [0x00, 0x02, 0x00, 0x01, 0x00, 0x02, 0x00, 0x00, 0x00, 0x02],
      [0x4e, 0x00, 0x00, 0x00],
      [0x00, 0x03, 0x00, 0x02, 0x00, 0x00, 0x00, 0x02],
      [0x45, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
      'GPS 50.0833N 14.4167E',
    ),
  )
  const xmp = segment(
    0xe1,
    'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta><exif:GPSLatitude>50,5N</exif:GPSLatitude></x:xmpmeta>',
  )
  const comment = segment(0xfe, 'taken at home, Vinohradská 12')

  it('drops EXIF and keeps the image', () => {
    const input = bytes(soiAndApp0, gpsExif, xmp, comment, jpeg.subarray(20))
    const output = stripMetadata(input, 'image/jpeg')
    expect(output).not.toBeNull()
    if (output === null) return
    expect([...output.subarray(0, 2)]).toEqual([0xff, 0xd8])
    expect([...output.subarray(-2)]).toEqual([0xff, 0xd9])
    expect(contains(output, [0xff, 0xe1])).toBe(false)
    expect(contains(output, 'Exif')).toBe(false)
    expect(contains(output, 'GPS')).toBe(false)
    expect(contains(output, 'Vinohradská')).toBe(false)
    expect(contains(output, 'Photoshop')).toBe(false)
    // Everything else, byte for byte: the frame, the tables and the scan are what decodes.
    expect(output).toEqual(bytes(soiAndApp0, image))
  })

  it('keeps colour and other application segments', () => {
    const icc = segment(0xe2, 'ICC_PROFILE\0\x01\x01profile')
    const adobe = segment(0xee, 'Adobe\0\x64\0\0\0\0\x01')
    const input = bytes(soiAndApp0, icc, adobe, comment, image)
    expect(stripMetadata(input, 'image/jpeg')).toEqual(
      bytes(soiAndApp0, icc, adobe, image),
    )
  })

  it('walks past scans: stuffed bytes and restarts stay, a comment between scans goes', () => {
    const sos = segment(0xda, [0x01, 0x01, 0x00, 0x00, 0x3f, 0x00])
    const scan = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56, 0x78]
    const dht = segment(0xc4, [0x00, 0x01, 0x02])
    const input = bytes(
      soiAndApp0,
      sos,
      scan,
      comment,
      dht,
      sos,
      scan,
      [0xff, 0xff, 0xd9],
    )
    // A fill byte before a marker is fine to keep; what follows it is still a marker.
    expect(stripMetadata(input, 'image/jpeg')).toEqual(
      bytes(soiAndApp0, sos, scan, dht, sos, scan, [0xff, 0xff, 0xd9]),
    )
  })

  it('leaves out anything after the end of the image', () => {
    const input = bytes(jpeg, 'motion photo or a trailer with a location')
    expect(stripMetadata(input, 'image/jpeg')).toEqual(bytes(soiAndApp0, image))
  })

  it('gives null for a file whose structure cannot be walked', () => {
    expect(stripMetadata(jpeg.subarray(0, 100), 'image/jpeg')).toBeNull()
    expect(stripMetadata(jpeg.subarray(0, jpeg.length - 2), 'image/jpeg')).toBe(
      null,
    )
    expect(stripMetadata(jpeg.subarray(2), 'image/jpeg')).toBeNull()
    expect(stripMetadata(new Uint8Array(0), 'image/jpeg')).toBeNull()
    expect(
      stripMetadata(bytes(soiAndApp0, [0xff, 0xe1, 0x00]), 'image/jpeg'),
    ).toBeNull()
    expect(
      stripMetadata(bytes(soiAndApp0, [0xff, 0xe1, 0x00, 0x01]), 'image/jpeg'),
    ).toBeNull()
  })
})

describe('stripMetadata: PNG', () => {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  const chunk = (type: string, data: ArrayLike<number> | string = []) => {
    const body = bytes(type, data)
    const length = body.length - 4
    const crc = crc32(body)
    return bytes(
      [
        length >>> 24,
        (length >> 16) & 0xff,
        (length >> 8) & 0xff,
        length & 0xff,
      ],
      body,
      [crc >>> 24, (crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff],
    )
  }
  const ihdr = chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0])
  const idat = chunk(
    'IDAT',
    [0x78, 0x9c, 0x63, 0xf8, 0x0f, 0x00, 0x01, 0x01, 0x01, 0x00],
  )
  const iend = chunk('IEND')
  const phys = chunk('pHYs', [0, 0, 0x0b, 0x13, 0, 0, 0x0b, 0x13, 1])

  it('drops text, Exif and time chunks and keeps the image with its CRCs', () => {
    const input = bytes(
      signature,
      ihdr,
      chunk('tEXt', 'Comment\0taken at home'),
      chunk('zTXt', 'Author\0\0xx'),
      chunk('iTXt', 'XML:com.adobe.xmp\0\0\0\0\0<x:xmpmeta/>'),
      chunk('eXIf', 'MM\0*GPS'),
      phys,
      chunk('tIME', [0x07, 0xea, 12, 3, 10, 0, 0]),
      idat,
      iend,
    )
    const output = stripMetadata(input, 'image/png')
    expect(output).toEqual(bytes(signature, ihdr, phys, idat, iend))
  })

  it('leaves out anything after IEND', () => {
    const input = bytes(signature, ihdr, idat, iend, 'hidden')
    expect(stripMetadata(input, 'image/png')).toEqual(
      bytes(signature, ihdr, idat, iend),
    )
  })

  it('gives null for a file whose structure cannot be walked', () => {
    const whole = bytes(signature, ihdr, idat, iend)
    expect(
      stripMetadata(whole.subarray(0, whole.length - 3), 'image/png'),
    ).toBe(null)
    expect(stripMetadata(bytes(signature, ihdr, idat), 'image/png')).toBeNull()
    expect(stripMetadata(whole.subarray(4), 'image/png')).toBeNull()
    expect(stripMetadata(bytes(signature, idat, iend), 'image/png')).toBeNull()
  })
})

describe('stripMetadata: WebP', () => {
  const le32 = (value: number) => [
    value & 0xff,
    (value >> 8) & 0xff,
    (value >> 16) & 0xff,
    (value >>> 24) & 0xff,
  ]
  const chunk = (fourCc: string, data: ArrayLike<number> | string) => {
    const body = bytes(data)
    return bytes(
      fourCc,
      le32(body.length),
      body,
      body.length % 2 === 1 ? [0] : [],
    )
  }
  const riff = (...chunks: Uint8Array[]) => {
    const body = bytes('WEBP', ...chunks)
    return bytes('RIFF', le32(body.length), body)
  }
  /** A 1 × 1 lossless image. */
  const vp8l = chunk(
    'VP8L',
    [
      0x2f, 0x00, 0x00, 0x00, 0x10, 0x07, 0x10, 0x11, 0x11, 0x88, 0x88, 0xfe,
      0x07,
    ],
  )
  // Flags: ICC (0x20), alpha (0x10), EXIF (0x08), XMP (0x04); canvas 1 × 1.
  const vp8x = (flags: number) =>
    chunk('VP8X', [flags, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  const iccp = chunk('ICCP', 'profile')

  it('drops EXIF and XMP chunks, clears their flags and fixes the size', () => {
    const input = riff(
      vp8x(0x20 | 0x10 | 0x08 | 0x04),
      iccp,
      vp8l,
      chunk('EXIF', 'MM\0*GPS 50N'),
      chunk('XMP ', '<x:xmpmeta>odd</x:xmpmeta>!'),
    )
    const output = stripMetadata(input, 'image/webp')
    expect(output).toEqual(riff(vp8x(0x20 | 0x10), iccp, vp8l))
    expect(contains(output ?? new Uint8Array(), 'GPS')).toBe(false)
  })

  it('leaves a simple file as it is, and drops what is after the RIFF', () => {
    expect(stripMetadata(riff(vp8l), 'image/webp')).toEqual(riff(vp8l))
    expect(stripMetadata(bytes(riff(vp8l), 'tail'), 'image/webp')).toEqual(
      riff(vp8l),
    )
  })

  it('gives null for a file whose structure cannot be walked', () => {
    const whole = riff(vp8x(0x08), vp8l, chunk('EXIF', 'MM'))
    expect(
      stripMetadata(whole.subarray(0, whole.length - 4), 'image/webp'),
    ).toBe(null)
    expect(stripMetadata(whole.subarray(0, 10), 'image/webp')).toBeNull()
    expect(stripMetadata(bytes('RIFF', le32(4), 'WEBX'), 'image/webp')).toBe(
      null,
    )
  })
})
