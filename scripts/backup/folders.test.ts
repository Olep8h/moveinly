import { describe, expect, it } from 'vitest'
import {
  ageInDays,
  folderOf,
  isTooOld,
  newestBackup,
  timeOfFolder,
} from './folders'

describe('backup folders', () => {
  it('names a folder by the UTC minute', () => {
    expect(folderOf(new Date('2026-12-13T05:17:42.120Z'))).toBe(
      '2026-12-13T0517Z',
    )
    expect(folderOf(new Date('2027-01-03T00:00:00Z'))).toBe('2027-01-03T0000Z')
  })

  it('reads a name back, and nothing else', () => {
    expect(timeOfFolder('2026-12-13T0517Z')?.toISOString()).toBe(
      '2026-12-13T05:17:00.000Z',
    )
    expect(timeOfFolder('2026-13-13T0517Z')).toBeNull()
    expect(timeOfFolder('2026-02-30T0517Z')).toBeNull()
    expect(timeOfFolder('2026-12-13T0517')).toBeNull()
    expect(timeOfFolder('../2026-12-13T0517Z')).toBeNull()
  })

  it('picks the newest folder that holds all three files', () => {
    const keys = [
      '2026-12-13T0517Z/db.dump.age',
      '2026-12-13T0517Z/images.tar.age',
      '2026-12-13T0517Z/manifest.json.age',
      '2026-12-20T0517Z/db.dump.age',
      '2026-12-20T0517Z/images.tar.age',
      'notes/manifest.json.age',
      'stray.txt',
    ]
    expect(newestBackup(keys)).toBe('2026-12-13T0517Z')
    expect(newestBackup([...keys, '2026-12-20T0517Z/manifest.json.age'])).toBe(
      '2026-12-20T0517Z',
    )
    expect(newestBackup([])).toBeNull()
  })

  it('counts whole days', () => {
    expect(
      ageInDays('2026-12-13T0517Z', new Date('2026-12-21T05:16:00Z')),
    ).toBe(7)
    expect(
      ageInDays('2026-12-13T0517Z', new Date('2026-12-21T05:17:00Z')),
    ).toBe(8)
    expect(() => ageInDays('x', new Date())).toThrow()
  })

  it('is too old past eight days, to the minute', () => {
    const folder = '2026-12-13T0800Z'
    expect(isTooOld(folder, new Date('2026-12-21T08:00:00Z'))).toBe(false)
    expect(isTooOld(folder, new Date('2026-12-21T08:01:00Z'))).toBe(true)
    expect(() => isTooOld('x', new Date())).toThrow()
  })
})
