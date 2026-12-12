import { describe, expect, it } from 'vitest'
import { MAX_TILE_CHARS, MAX_TILES_CHARS } from './limits'
import { readDraftRequest } from './request'
import { base64Of, jpegHead, requestBody } from './fixtures/request'

type Body = ReturnType<typeof requestBody>
const withTile = (index: number, change: Record<string, unknown>): Body => {
  const body = requestBody()
  body.tiles[index] = { ...body.tiles[index], ...change }
  return body
}

describe('readDraftRequest', () => {
  it('takes the sheet and its quarters, with each tile’s own size', () => {
    const input = readDraftRequest(requestBody())
    expect(input?.width).toBe(1000)
    expect(input?.tiles.map((tile) => tile.role)).toEqual([
      'whole',
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ])
    expect(input?.tiles[0].shown).toEqual({ width: 1000, height: 800 })
    expect(input?.tiles[2]).toMatchObject({
      rect: { x: 450, y: 0, width: 550, height: 440 },
      shown: { width: 1100, height: 880 },
    })
  })

  it('takes the language of the notes, English when none is said', () => {
    expect(readDraftRequest(requestBody())?.locale).toBe('en')
    expect(readDraftRequest({ ...requestBody(), locale: 'cs' })?.locale).toBe(
      'cs',
    )
  })

  it('puts the tiles in their order whatever order they came in', () => {
    const body = requestBody()
    body.tiles.reverse()
    expect(readDraftRequest(body)?.tiles[0].role).toBe('whole')
  })

  it('takes a JPEG tile', () => {
    expect(
      readDraftRequest(
        withTile(1, {
          mediaType: 'image/jpeg',
          data: base64Of(jpegHead(1100, 880), 3000),
        }),
      ),
    ).not.toBeNull()
  })

  it.each([
    [
      'a tile missing',
      () => ({ ...requestBody(), tiles: requestBody().tiles.slice(1) }),
    ],
    ['a role twice', () => withTile(2, { role: 'top-left' })],
    ['a field more', () => withTile(0, { url: 'https://example.com/a.png' })],
    ['a type it is not', () => withTile(0, { mediaType: 'image/jpeg' })],
    ['a GIF', () => withTile(0, { mediaType: 'image/gif' })],
    [
      'data that is not base64',
      () => withTile(1, { data: 'data:image/webp;base64,AAAA' }),
    ],
    ['a tile outside the sheet', () => withTile(4, { x: 600 })],
    ['the whole sheet not at 0, 0', () => withTile(0, { x: 1 })],
    [
      'the whole sheet of another size than said',
      () => ({ ...requestBody(), width: 1001 }),
    ],
    ['a side past 8000 px', () => ({ ...requestBody(), width: 9000 })],
    [
      'a tile too large',
      () => withTile(1, { data: 'A'.repeat(MAX_TILE_CHARS + 4) }),
    ],
    ['not an object', () => 'tiles'],
    ['a language the app has not', () => ({ ...requestBody(), locale: 'de' })],
    ['a language that is not a word', () => ({ ...requestBody(), locale: 7 })],
  ])('refuses %s', (_name, body) => {
    expect(readDraftRequest(body())).toBeNull()
  })

  it('takes at most 4 MB of base64 a tile and 12 MB in all', () => {
    expect(MAX_TILE_CHARS).toBe(4 * 1024 * 1024)
    expect(MAX_TILES_CHARS).toBe(12 * 1024 * 1024)
    const sized = (chars: number) => {
      const body = requestBody()
      for (const tile of body.tiles.slice(1))
        tile.data += 'A'.repeat(chars - tile.data.length)
      return body
    }
    expect(readDraftRequest(sized(2_600_000))).not.toBeNull()
    expect(readDraftRequest(sized(3_200_000))).toBeNull()
  })

  it('refuses tiles of more than 12 MB in all', () => {
    const body = requestBody()
    const huge =
      body.tiles[1].data +
      'A'.repeat(MAX_TILE_CHARS - body.tiles[1].data.length)
    for (const tile of body.tiles.slice(1)) tile.data = huge
    expect(readDraftRequest(body)).toBeNull()
  })
})
