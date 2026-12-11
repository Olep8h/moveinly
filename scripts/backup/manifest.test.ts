import { describe, expect, it } from 'vitest'
import {
  compareImages,
  compareTables,
  manifestSchema,
  missingTables,
  parseRowCounts,
  parseTableNames,
} from './manifest'

const SHA = 'a'.repeat(64)

describe('manifest', () => {
  it('reads row counts and table names from psql', () => {
    expect(parseRowCounts('neon_auth.user\t4\npublic.projects\t12\n')).toEqual([
      { table: 'neon_auth.user', rows: 4 },
      { table: 'public.projects', rows: 12 },
    ])
    expect(parseRowCounts('')).toEqual([])
    expect(() => parseRowCounts('public.projects\tmany')).toThrow()
    expect(() => parseRowCounts('public.projects\t1\t2')).toThrow()
    expect(parseTableNames('a.b\n c.d \n\n')).toEqual(['a.b', 'c.d'])
  })

  it('finds differing tables', () => {
    const expected = [
      { table: 'public.projects', rows: 12 },
      { table: 'neon_auth.user', rows: 4 },
      { table: 'public.feedback', rows: 1 },
    ]
    expect(compareTables(expected, expected)).toEqual([])
    expect(
      compareTables(expected, [
        { table: 'public.projects', rows: 11 },
        { table: 'neon_auth.user', rows: 4 },
        { table: 'public.extra', rows: 0 },
      ]),
    ).toEqual([
      { table: 'public.extra', expected: null, found: 0 },
      { table: 'public.feedback', expected: 1, found: null },
      { table: 'public.projects', expected: 12, found: 11 },
    ])
  })

  it('finds tables on one side only', () => {
    expect(missingTables(['a.x', 'b.y'], ['b.y', 'c.z'])).toEqual({
      notRestored: ['a.x'],
      notInProduction: ['c.z'],
    })
  })

  it('checks images', () => {
    const expected = [
      { key: 'u/1', size: 3, sha256: SHA },
      { key: 'u/2', size: 4, sha256: SHA },
      { key: 'u/3', size: 5, sha256: SHA },
    ]
    expect(compareImages(expected, expected)).toEqual({
      missing: 0,
      differing: 0,
      extra: 0,
    })
    expect(
      compareImages(expected, [
        { key: 'u/1', size: 3, sha256: SHA },
        { key: 'u/2', size: 4, sha256: 'b'.repeat(64) },
        { key: 'u/4', size: 1, sha256: SHA },
      ]),
    ).toEqual({ missing: 1, differing: 1, extra: 1 })
  })

  it('validates a manifest', () => {
    const manifest = {
      version: 1,
      folder: '2026-12-13T0517Z',
      postgres: { server: 18, client: 18 },
      dataLeftOut: ['public.catalogue_*'],
      tables: [{ table: 'public.projects', rows: 2 }],
      images: [{ key: 'u/1', size: 3, sha256: SHA }],
    }
    expect(manifestSchema.parse(manifest)).toEqual(manifest)
    expect(() => manifestSchema.parse({ ...manifest, version: 2 })).toThrow()
    expect(() =>
      manifestSchema.parse({
        ...manifest,
        images: [{ key: 'u/1', size: 3, sha256: 'x' }],
      }),
    ).toThrow()
  })
})
