import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { createMemoryImageStore } from '#/features/editor/underlay/imageStore'
import { createProjectDatabase } from './database'
import { createDexieRepository } from './dexieRepository'
import { importProjectFile } from './importProjectFile'
import { MAX_PROJECT_FILE_BYTES } from './projectFile'

let count = 0
const storage = () => ({
  repository: createDexieRepository(createProjectDatabase(`import-${++count}`)),
  images: createMemoryImageStore(() =>
    Promise.resolve({ width: 10, height: 10 }),
  ),
})
const plan = {
  ...createEmptyPlan(),
  rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
}
const file = (text: string, name: string) =>
  new File([text], name, { type: 'application/json' })

describe('importProjectFile', () => {
  it('makes a project from a bare plan, named after the file', async () => {
    const target = storage()
    const result = await importProjectFile(
      file(JSON.stringify(plan), 'Flat in Karlín.moveinly.json'),
      target,
      'New project',
    )
    if (!result.ok) throw new Error(result.reason)
    expect(result.project.name).toBe('Flat in Karlín')
    expect(result.removed).toBe(0)
    const stored = await target.repository.get(result.project.id)
    expect(stored?.plan?.rooms).toHaveLength(1)
  })

  it('uses the default name when neither the file nor its name gives one', async () => {
    const result = await importProjectFile(
      file(JSON.stringify(plan), '.json'),
      storage(),
      'New project',
    )
    expect(result.ok && result.project.name).toBe('New project')
  })

  it('says why a file is not taken, and creates nothing', async () => {
    const target = storage()
    expect(
      await importProjectFile(file('not json', 'a.json'), target, 'x'),
    ).toEqual({ ok: false, reason: 'not-json' })
    expect(
      await importProjectFile(
        file(JSON.stringify({ ...plan, schemaVersion: 999 }), 'a.json'),
        target,
        'x',
      ),
    ).toEqual({ ok: false, reason: 'newer-version' })
    const huge = new File(
      [new Uint8Array(MAX_PROJECT_FILE_BYTES + 1)],
      'a.json',
    )
    expect(await importProjectFile(huge, target, 'x')).toEqual({
      ok: false,
      reason: 'too-large',
    })
    expect(await target.repository.list()).toEqual([])
  })

  it('brings a plan in without its image when the file has none for it', async () => {
    const withUnderlay = {
      ...plan,
      underlay: {
        imageId: 'gone',
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 1,
        locked: true,
      },
    }
    const result = await importProjectFile(
      file(JSON.stringify(withUnderlay), 'a.json'),
      storage(),
      'x',
    )
    expect(result.ok && result.project.plan.underlay).toBeUndefined()
  })
})
