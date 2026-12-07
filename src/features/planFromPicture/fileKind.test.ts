import { describe, expect, it } from 'vitest'
import { sniffFileKind } from './fileKind'

const bytes = (...values: Array<number | string>) =>
  new Uint8Array(
    values.flatMap((v) =>
      typeof v === 'number' ? [v] : [...v].map((c) => c.charCodeAt(0)),
    ),
  )

describe('what a file is', () => {
  it('knows the pictures by their first bytes', () => {
    expect(sniffFileKind(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg')
    expect(sniffFileKind(bytes(0x89, 'PNG', 0x0d, 0x0a, 0x1a, 0x0a, 0))).toBe(
      'png',
    )
    expect(sniffFileKind(bytes('RIFF', 0, 0, 0, 0, 'WEBPVP8 '))).toBe('webp')
  })
  it('knows a PDF, also after a few stray bytes', () => {
    expect(sniffFileKind(bytes('%PDF-1.7\n'))).toBe('pdf')
    expect(sniffFileKind(bytes(0, 0, '%PDF-1.4'))).toBe('pdf')
  })
  it('refuses anything else, whatever it is called', () => {
    expect(sniffFileKind(bytes('GIF89a'))).toBeNull()
    expect(sniffFileKind(bytes('RIFF', 0, 0, 0, 0, 'WAVE'))).toBeNull()
    expect(sniffFileKind(new Uint8Array())).toBeNull()
  })
})
