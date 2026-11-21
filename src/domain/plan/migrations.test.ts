import { CURRENT_SCHEMA_VERSION } from './schema'
import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { PlanParseError, migrateToVersion, parsePlan } from './migrations'
import type { Migration, PlanParseErrorCode } from './migrations'

function parseError(input: unknown): PlanParseError {
  try {
    parsePlan(input)
  } catch (error) {
    if (error instanceof PlanParseError) return error
    throw error
  }
  throw new Error('Expected parsePlan to throw')
}

describe('parsePlan', () => {
  it('returns a valid document unchanged', () => {
    const plan = {
      ...createEmptyPlan(),
      rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
    }
    expect(parsePlan(plan)).toEqual(plan)
  })

  it('survives a JSON round trip', () => {
    const plan = createEmptyPlan()
    expect(parsePlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
  })

  it.each<[string, unknown, PlanParseErrorCode]>([
    ['null', null, 'not-an-object'],
    ['an array', [], 'not-an-object'],
    ['a string', 'x', 'not-an-object'],
    ['a number', 1, 'not-an-object'],
    ['undefined', undefined, 'not-an-object'],
    ['a missing version', {}, 'invalid-version'],
    ['a string version', { schemaVersion: '1' }, 'invalid-version'],
    ['version 0', { schemaVersion: 0 }, 'invalid-version'],
    ['a fractional version', { schemaVersion: 1.5 }, 'invalid-version'],
    ['a newer version', { schemaVersion: 99 }, 'unsupported-version'],
    [
      'a document with the right version only',
      { schemaVersion: 1 },
      'invalid-document',
    ],
  ])('rejects %s', (_label, input, code) => {
    const error = parseError(input)
    expect(error.code).toBe(code)
    expect(error.name).toBe('PlanParseError')
  })

  it('upgrades a version 1 document: doors get a hinge and a swing side', () => {
    const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
    const host = {
      kind: 'roomEdge',
      roomId: room.id,
      pointId: room.points[0].id,
    }
    const opening = {
      host,
      offset: 500,
      width: 800,
      height: 2000,
      sillHeight: 0,
    }
    // A version 1 room has no kind, and a version 1 document no structures.
    const { kind: _kind, ...oldRoom } = room
    const { structures: _structures, ...oldPlan } = createEmptyPlan()
    const v1 = {
      ...oldPlan,
      schemaVersion: 1,
      rooms: [oldRoom],
      openings: [
        { id: 'door', type: 'door', ...opening },
        { id: 'window', type: 'window', ...opening, offset: 2000 },
      ],
    }

    const plan = parsePlan(v1)
    expect(plan.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(plan.openings).toEqual([
      {
        id: 'door',
        type: 'door',
        ...opening,
        hinge: 'start',
        swing: 'left',
        operation: 'swing',
      },
      { id: 'window', type: 'window', ...opening, offset: 2000 },
    ])
    // The input is not modified.
    expect(v1.openings[0]).not.toHaveProperty('hinge')
  })

  it('upgrades a version 2 document: rooms get a kind, items a shape, the plan a list of structures', () => {
    const { kind: _kind, ...room } = createRectRoom({
      x: 0,
      y: 0,
      width: 4000,
      depth: 3000,
    })
    const { shape: _shape, ...item } = createItem({
      kind: 'sofa',
      name: 'Sofa',
      x: 1000,
      y: 1000,
      width: 2200,
      depth: 950,
      height: 850,
      color: '#fbc1b8',
    })
    const { structures: _structures, ...empty } = createEmptyPlan()
    const v2 = { ...empty, schemaVersion: 2, rooms: [room], items: [item] }

    const plan = parsePlan(v2)
    expect(plan.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(plan.rooms[0]).toEqual({ ...room, kind: 'room' })
    expect(plan.items[0]).toEqual({ ...item, shape: { kind: 'rect' } })
    expect(plan.structures).toEqual([])
    // The input is not modified.
    expect(v2.rooms[0]).not.toHaveProperty('kind')
  })

  it('reports a version 1 document whose openings are not a list', () => {
    const error = parseError({
      ...createEmptyPlan(),
      schemaVersion: 1,
      openings: 'none',
    })
    expect(error.code).toBe('invalid-document')
  })

  it('lists what is wrong with an invalid document', () => {
    const error = parseError({ ...createEmptyPlan(), ceilingHeight: -1 })
    expect(error.code).toBe('invalid-document')
    expect(error.issues).toEqual([
      expect.objectContaining({ path: 'ceilingHeight' }),
    ])
  })
})

describe('migrateToVersion', () => {
  const addA: Migration = (doc) => ({ ...doc, a: true, schemaVersion: 2 })
  const addB: Migration = (doc) => ({
    ...doc,
    b: doc.a === true,
    schemaVersion: 3,
  })

  it('applies every step in order', () => {
    expect(
      migrateToVersion({ schemaVersion: 1 }, { 1: addA, 2: addB }, 3),
    ).toEqual({
      schemaVersion: 3,
      a: true,
      b: true,
    })
  })

  it('starts from the version of the document', () => {
    expect(
      migrateToVersion({ schemaVersion: 2, a: true }, { 1: addA, 2: addB }, 3),
    ).toEqual({
      schemaVersion: 3,
      a: true,
      b: true,
    })
  })

  it('returns a current document untouched', () => {
    const doc = { schemaVersion: 3 }
    expect(migrateToVersion(doc, { 1: addA, 2: addB }, 3)).toBe(doc)
  })

  it('fails when a step is missing', () => {
    expect(() =>
      migrateToVersion({ schemaVersion: 1 }, { 1: addA }, 3),
    ).toThrowError(expect.objectContaining({ code: 'unsupported-version' }))
  })

  it('fails when a migration does not advance the version', () => {
    const stuck: Migration = (doc) => ({ ...doc })
    expect(() =>
      migrateToVersion({ schemaVersion: 1 }, { 1: stuck }, 2),
    ).toThrowError(PlanParseError)
  })
})
