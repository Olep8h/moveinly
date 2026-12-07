import { describe, expect, it } from 'vitest'
import { toBase64 } from './base64'

describe('base64', () => {
  it('matches the platform on small and chunked inputs', () => {
    const small = new Uint8Array([0, 1, 2, 250, 255])
    expect(toBase64(small)).toBe(Buffer.from(small).toString('base64'))
    const large = new Uint8Array(100_000).map((_, i) => (i * 31) % 256)
    expect(toBase64(large)).toBe(Buffer.from(large).toString('base64'))
  })
})
