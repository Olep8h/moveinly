import { CURRENT_SCHEMA_VERSION, planSchema } from './schema'
import type { PlanDocument } from './schema'

export type PlanParseErrorCode =
  | 'not-an-object'
  | 'invalid-version'
  | 'unsupported-version'
  | 'invalid-document'

export interface PlanParseIssue {
  /** Dot-separated path to the offending value, e.g. "rooms.0.points.1.x". */
  path: string
  message: string
}

export class PlanParseError extends Error {
  readonly code: PlanParseErrorCode
  readonly issues?: ReadonlyArray<PlanParseIssue>

  constructor(
    code: PlanParseErrorCode,
    message: string,
    issues?: ReadonlyArray<PlanParseIssue>,
  ) {
    super(message)
    this.name = 'PlanParseError'
    this.code = code
    this.issues = issues
  }
}

type RawDocument = Record<string, unknown>

/** Upgrades a document from version N to N + 1. Must set the new `schemaVersion`. */
export type Migration = (doc: RawDocument) => RawDocument

/**
 * Migrations keyed by the version they upgrade from.
 * Any change to the shape of the plan document adds one entry here and bumps CURRENT_SCHEMA_VERSION.
 */
const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // Version 2: a door records where its hinges are and which way it opens.
  1: (doc) => ({
    ...doc,
    schemaVersion: 2,
    openings: Array.isArray(doc.openings)
      ? doc.openings.map((opening: unknown) =>
          isPlainObject(opening) && opening.type === 'door'
            ? { hinge: 'start', swing: 'left', ...opening }
            : opening,
        )
      : doc.openings,
  }),
  // Version 3: furniture shapes, structures (columns), kinds of rooms and of their edges.
  // Everything that existed was an ordinary room and a rectangular item.
  2: (doc) => ({
    ...doc,
    schemaVersion: 3,
    rooms: Array.isArray(doc.rooms)
      ? doc.rooms.map((room: unknown) =>
          isPlainObject(room) ? { kind: 'room', ...room } : room,
        )
      : doc.rooms,
    items: Array.isArray(doc.items)
      ? doc.items.map((item: unknown) =>
          isPlainObject(item) ? { shape: { kind: 'rect' }, ...item } : item,
        )
      : doc.items,
    structures: doc.structures ?? [],
  }),
  // Version 4: passages, sliding and pocket doors, U-shaped items, how items stack.
  // Every door there was is a hinged one.
  3: (doc) => ({
    ...doc,
    schemaVersion: 4,
    openings: Array.isArray(doc.openings)
      ? doc.openings.map((opening: unknown) =>
          isPlainObject(opening) && opening.type === 'door'
            ? { ...opening, operation: 'swing' }
            : opening,
        )
      : doc.openings,
  }),
  // Version 5: real products, kept with the plan. `productId` on an item was reserved until
  // now, with nothing to point at: whatever stood there goes.
  4: (doc) => ({
    ...doc,
    schemaVersion: 5,
    items: Array.isArray(doc.items)
      ? doc.items.map((item: unknown) => {
          if (!isPlainObject(item)) return item
          const { productId: _reserved, ...rest } = item
          return rest
        })
      : doc.items,
    products: [],
  }),
  // Version 6: an item can stand on another, take its size from its product, and things can
  // be locked. All of it is optional: an older document only gets the new number.
  5: (doc) => ({ ...doc, schemaVersion: 6 }),
  // Version 7: a product from the catalogue keeps its palette and materials, for the 3D view.
  // A room keeps its budget (`room.budget`). All of it is optional: an older document only
  // gets the new number.
  6: (doc) => ({ ...doc, schemaVersion: 7 }),
  // Version 8: a plan image may show only a part of itself (`underlay.crop`, the sheet cut down to
  // a draft's rooms). Optional: an older document only gets the new number.
  7: (doc) => ({ ...doc, schemaVersion: 8 }),
}

function isPlainObject(value: unknown): value is RawDocument {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readVersion(doc: RawDocument): number {
  const version = doc.schemaVersion
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1
  ) {
    throw new PlanParseError(
      'invalid-version',
      'The plan has no valid schema version',
    )
  }
  return version
}

/** Runs the migration chain from the document's version up to `target`. */
export function migrateToVersion(
  doc: RawDocument,
  migrations: Readonly<Record<number, Migration>>,
  target: number,
): RawDocument {
  let current = doc
  let version = readVersion(current)

  while (version < target) {
    const migration = migrations[version] as Migration | undefined
    if (!migration) {
      throw new PlanParseError(
        'unsupported-version',
        `No migration from plan schema version ${version}`,
      )
    }
    current = migration(current)
    if (current.schemaVersion !== version + 1) {
      throw new PlanParseError(
        'invalid-document',
        `Migration from plan schema version ${version} did not produce version ${version + 1}`,
      )
    }
    version += 1
  }
  return current
}

/**
 * The only way a plan document enters the app (browser storage, JSON import).
 * Migrates older versions to the current one, then validates.
 * Throws PlanParseError.
 */
export function parsePlan(input: unknown): PlanDocument {
  if (!isPlainObject(input)) {
    throw new PlanParseError('not-an-object', 'The plan must be an object')
  }
  if (readVersion(input) > CURRENT_SCHEMA_VERSION) {
    throw new PlanParseError(
      'unsupported-version',
      `Plan schema version ${String(input.schemaVersion)} is newer than this app supports (${CURRENT_SCHEMA_VERSION})`,
    )
  }

  const result = planSchema.safeParse(
    migrateToVersion(input, MIGRATIONS, CURRENT_SCHEMA_VERSION),
  )
  if (!result.success) {
    throw new PlanParseError(
      'invalid-document',
      'The plan document is not valid',
      result.error.issues.map((issue) => ({
        path: issue.path.map(String).join('.'),
        message: issue.message,
      })),
    )
  }
  return result.data
}
