import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import {
  MAX_PROJECT_FILE_BYTES,
  parseProjectFile,
  projectFileName,
  serializeProject,
} from './projectFile'
import type { PlanDocument } from '#/domain'

const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [
    createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000, name: 'Hall' }),
  ],
  underlay: {
    imageId: 'image-1',
    x: 0,
    y: 0,
    mmPerPixel: 10,
    opacity: 0.5,
    locked: true,
  },
}
const project = { name: 'Our flat', plan }

describe('project file', () => {
  it('round-trips a project, without the plan image', () => {
    const text = serializeProject(project, 1_700_000_000_000)
    const parsed = parseProjectFile(text)
    const { underlay: _underlay, ...planWithoutImage } = plan
    expect(parsed).toEqual({
      ok: true,
      removed: 0,
      project: { name: 'Our flat', plan: planWithoutImage },
    })
  })

  it('round-trips a project with its plan image, keeping where the image is and its scale', () => {
    const image = { name: 'plan.png', type: 'image/png', data: 'aGVsbG8=' }
    const parsed = parseProjectFile(
      serializeProject(project, 1_700_000_000_000, image),
    )
    expect(parsed).toEqual({
      ok: true,
      removed: 0,
      project: { name: 'Our flat', plan, image },
    })
  })

  it('reads the plan of a file whose image is broken, without the image', () => {
    const file = JSON.parse(serializeProject(project, 0))
    for (const image of [null, 'plan.png', { name: 'p.png', data: '' }]) {
      const parsed = parseProjectFile(JSON.stringify({ ...file, image }))
      expect(parsed.ok && parsed.project.image).toBeUndefined()
      expect(parsed.ok && parsed.project.plan.rooms).toHaveLength(1)
    }
  })

  it('does not carry an image for a plan that has none', () => {
    const { underlay: _underlay, ...bare } = plan
    const image = { name: 'plan.png', type: 'image/png', data: 'aGVsbG8=' }
    const text = serializeProject({ name: 'Bare', plan: bare }, 0, image)
    expect(JSON.parse(text)).not.toHaveProperty('image')
    expect(parseProjectFile(text)).toEqual({
      ok: true,
      removed: 0,
      project: { name: 'Bare', plan: bare },
    })
  })

  it('is readable JSON that says what it is', () => {
    const file = JSON.parse(serializeProject(project, 1_700_000_000_000))
    expect(file).toMatchObject({
      format: 'moveinly-project',
      formatVersion: 1,
      name: 'Our flat',
      exportedAt: '2023-11-14T22:13:20.000Z',
    })
  })

  it('migrates a plan written by an older version of the app', () => {
    const { structures: _structures, ...old } = createEmptyPlan()
    const text = JSON.stringify({
      format: 'moveinly-project',
      formatVersion: 1,
      name: 'Old',
      plan: { ...old, schemaVersion: 2 },
    })
    expect(parseProjectFile(text)).toEqual({
      ok: true,
      removed: 0,
      project: { name: 'Old', plan: createEmptyPlan() },
    })
  })

  it('accepts a bare plan document as well', () => {
    expect(parseProjectFile(JSON.stringify(createEmptyPlan()))).toEqual({
      ok: true,
      removed: 0,
      project: { name: '', plan: createEmptyPlan() },
    })
  })

  it.each([
    ['text that is not JSON', 'hello', 'not-json'],
    ['JSON that is not a project', '{"a":1}', 'not-a-project'],
    ['a list', '[]', 'not-a-project'],
    [
      'a project from a newer app',
      JSON.stringify({
        format: 'moveinly-project',
        formatVersion: 1,
        name: 'New',
        plan: { ...createEmptyPlan(), schemaVersion: 999 },
      }),
      'newer-version',
    ],
    [
      'a newer file format',
      JSON.stringify({ format: 'moveinly-project', formatVersion: 2 }),
      'newer-version',
    ],
    [
      'a damaged plan',
      JSON.stringify({
        format: 'moveinly-project',
        formatVersion: 1,
        name: 'Bad',
        plan: { ...createEmptyPlan(), ceilingHeight: -5 },
      }),
      'invalid-plan',
    ],
  ])('refuses %s', (_label, text, reason) => {
    expect(parseProjectFile(text)).toEqual({ ok: false, reason })
  })

  it('takes out of an imported plan what cannot be', () => {
    const [room] = plan.rooms
    const text = JSON.stringify({
      ...createEmptyPlan(),
      rooms: [room],
      openings: [
        {
          id: 'door',
          type: 'door',
          host: {
            kind: 'roomEdge',
            roomId: room.id,
            pointId: room.points[0].id,
          },
          offset: 0,
          // Wider than the 4 m wall it is in.
          width: 9000,
          height: 2000,
          sillHeight: 0,
          hinge: 'start',
          swing: 'left',
          operation: 'swing',
        },
      ],
    })
    const parsed = parseProjectFile(text)
    expect(parsed.ok && parsed.removed).toBe(1)
    expect(parsed.ok && parsed.project.plan.openings).toEqual([])
    expect(parsed.ok && parsed.project.plan.rooms).toEqual([room])
  })

  it('refuses a file that is too large to be a plan', () => {
    expect(
      parseProjectFile('x'.repeat(10), MAX_PROJECT_FILE_BYTES + 1),
    ).toEqual({ ok: false, reason: 'too-large' })
  })

  it('makes a safe file name from the project name', () => {
    expect(projectFileName('Our flat / Praha 7')).toBe(
      'our-flat-praha-7.moveinly.json',
    )
    expect(projectFileName('Byt Žižkov')).toBe('byt-zizkov.moveinly.json')
    expect(projectFileName('  ')).toBe('project.moveinly.json')
    // Names in other scripts stay readable instead of all becoming "project".
    expect(projectFileName('Квартира 5')).toBe('квартира-5.moveinly.json')
  })
})
