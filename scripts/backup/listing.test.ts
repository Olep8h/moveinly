import { describe, expect, it } from 'vitest'
import { parseListing } from './listing'

const page = (contents: string, tail = '<IsTruncated>false</IsTruncated>') =>
  `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>plan-images</Name>${contents}${tail}</ListBucketResult>`

describe('parseListing', () => {
  it('reads keys and sizes, unescaping the XML', () => {
    const xml = page(
      '<Contents><Key>user%201/0f8e-a&amp;b</Key><LastModified>2026-12-01T00:00:00Z</LastModified><Size>1234</Size></Contents>' +
        '<Contents><Key>feedback/abc</Key><Size>0</Size></Contents>',
    )
    expect(parseListing(xml)).toEqual({
      objects: [
        { key: 'user%201/0f8e-a&b', size: 1234 },
        { key: 'feedback/abc', size: 0 },
      ],
      next: null,
    })
  })

  it('gives the token of the next page', () => {
    const xml = page(
      '<Contents><Key>a</Key><Size>1</Size></Contents>',
      '<IsTruncated>true</IsTruncated><NextContinuationToken>tok&amp;en</NextContinuationToken>',
    )
    expect(parseListing(xml).next).toBe('tok&en')
  })

  it('reads an empty bucket', () => {
    expect(parseListing(page(''))).toEqual({ objects: [], next: null })
  })

  it('refuses what it cannot read', () => {
    expect(() =>
      parseListing(page('<Contents><Key>a</Key></Contents>')),
    ).toThrow()
    expect(() =>
      parseListing(page('', '<IsTruncated>true</IsTruncated>')),
    ).toThrow()
  })
})
