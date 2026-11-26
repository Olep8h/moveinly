import { describe, expect, it } from 'vitest'
import { decodeFeed, withIdleTimeout } from './feedStream'

async function collect(source: AsyncIterable<string>): Promise<string> {
  let text = ''
  for await (const chunk of source) text += chunk
  return text
}
async function* bytes(...parts: number[][]): AsyncIterable<Uint8Array> {
  for (const part of parts) yield new Uint8Array(part)
}
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0))

describe('decodeFeed', () => {
  it('reads UTF-8, the default', async () => {
    const encoded = [...new TextEncoder().encode('<a>Šířka</a>')]
    expect(
      await collect(decodeFeed(bytes(encoded.slice(0, 5), encoded.slice(5)))),
    ).toBe('<a>Šířka</a>')
  })

  it('reads the encoding the XML declaration names', async () => {
    const head = ascii('<?xml version="1.0" encoding="windows-1250"?><a>')
    // Š í ř k a in windows-1250.
    const word = [0x8a, 0xed, 0xf8, 0x6b, 0x61]
    expect(await collect(decodeFeed(bytes(head, word, ascii('</a>'))))).toBe(
      '<?xml version="1.0" encoding="windows-1250"?><a>Šířka</a>',
    )
  })
})

describe('withIdleTimeout', () => {
  it('passes chunks on', async () => {
    async function* source(): AsyncIterable<string> {
      yield 'a'
      yield 'b'
    }
    expect(await collect(withIdleTimeout(source(), 50))).toBe('ab')
  })

  it('stops a feed that stalls', async () => {
    async function* source(): AsyncIterable<string> {
      yield 'a'
      await new Promise(() => {})
    }
    await expect(collect(withIdleTimeout(source(), 20))).rejects.toThrow(
      'the feed stalled',
    )
  })
})
