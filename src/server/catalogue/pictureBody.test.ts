import { describe, expect, it } from 'vitest'
import { readPictureBody } from './pictureBody'

/** A body of `pieces` chunks of `size` bytes that counts what was pulled from it. */
function streamed(pieces: number, size: number) {
  let pulled = 0
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (pulled === pieces) return controller.close()
      pulled++
      controller.enqueue(new Uint8Array(size).fill(7))
    },
  })
  return { body, pulled: () => pulled }
}

describe('readPictureBody (M5)', () => {
  it('reads a body within the cap whole', async () => {
    const bytes = await readPictureBody(
      new Response(new Uint8Array([1, 2, 3])),
      10,
    )
    expect(bytes && [...bytes]).toEqual([1, 2, 3])
  })

  it('refuses by content-length without reading the body', async () => {
    const source = streamed(5, 4)
    const response = new Response(source.body, {
      headers: { 'content-length': '20' },
    })
    expect(await readPictureBody(response, 10)).toBeNull()
    expect(source.pulled()).toBeLessThanOrEqual(1)
  })

  it('stops reading past the cap when the length is not stated', async () => {
    const source = streamed(1000, 4)
    expect(await readPictureBody(new Response(source.body), 10)).toBeNull()
    expect(source.pulled()).toBeLessThan(10)
  })

  it('an empty body is no picture', async () => {
    expect(await readPictureBody(new Response(''), 10)).toBeNull()
    expect(await readPictureBody(new Response(null), 10)).toBeNull()
  })
})
