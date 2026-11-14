// Projects of signed-in users in Postgres. Plain functions over a database and the id of the
// user who asks: no HTTP and no sign-in here. Every function looks only at that user's projects;
// someone else's project is indistinguishable from one that does not exist.
import { and, count, desc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { PlanParseError, parsePlan } from '#/domain'
import { projects } from '#/db/schema'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type { PlanDocument } from '#/domain'
import type { ProjectRow } from '#/db/schema'

/** Any Drizzle Postgres database: Neon over HTTP on the server, PGlite in tests. */
export type ProjectsDb = PgDatabase<PgQueryResultHKT, Record<string, unknown>>

/** An account holds at most this many projects. A technical ceiling, not a pricing plan. */
export const MAX_PROJECTS_PER_OWNER = 50
/** A plan document may be this large as JSON (bytes of UTF-8). A large flat with furniture is a few hundred kilobytes. */
export const MAX_PLAN_JSON_BYTES = 500_000
const MAX_NAME_LENGTH = 80
const DEFAULT_NAME = 'Untitled'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** A project as the server gives it out. Times are milliseconds since the epoch, as in the browser. */
export interface CloudProject {
  id: string
  name: string
  plan: PlanDocument
  /** Counts the accepted writes: a write must name the revision it was made from. */
  revision: number
  createdAt: number
  updatedAt: number
}

/** A project in a list: enough to tell whether this browser's copy is the current one. */
export interface CloudProjectSummary {
  id: string
  name: string
  revision: number
  updatedAt: number
  /** Deleted on purpose: other devices should let go of it too. */
  isDeleted: boolean
}

export type RemoveResult =
  | 'removed'
  /** It has changed since the revision the caller had: it is not deleted. */
  | 'conflict'
  | 'not-found'

export type PutResult =
  | { ok: true; project: CloudProject }
  /** The project has changed since the revision the write was made from: nothing was written. */
  | { ok: false; reason: 'conflict'; current: CloudProject }
  /** Not a plan this app can read, or not an id. */
  | { ok: false; reason: 'invalid' }
  | { ok: false; reason: 'too-large' }
  /** The account is full. */
  | { ok: false; reason: 'limit' }
  /** Deleted, or someone else's. */
  | { ok: false; reason: 'not-found' }

function toCloud(row: ProjectRow): CloudProject {
  return {
    id: row.id,
    name: row.name,
    plan: row.plan,
    revision: row.revision,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  }
}

function cleanName(name: string): string {
  return name.trim().slice(0, MAX_NAME_LENGTH)
}

/**
 * In JSON text, the escapes of what Postgres cannot keep in `jsonb`: a NUL character, or half
 * of a surrogate pair (`JSON.stringify` writes exactly these as \uXXXX escapes). An escaped
 * backslash before a "u" is ordinary text and does not count.
 */
const UNSTORABLE_ESCAPE = /(?<!\\)(?:\\\\)*\\u(?:0000|d[89a-f][0-9a-f]{2})/i

const LONE_SURROGATE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/

/** False for text a `text` column cannot keep. */
function isStorableText(text: string): boolean {
  return !text.includes('\0') && !LONE_SURROGATE.test(text)
}

/**
 * Every project of an owner as a summary, the most recently changed first, deleted ones
 * included: a device learns that a project is gone from being told so, never from its absence.
 * Plans are fetched one by one with `getProject`, only where the revision differs.
 */
export async function listProjects(
  db: ProjectsDb,
  ownerId: string,
): Promise<CloudProjectSummary[]> {
  if (ownerId === '') return []
  const rows = await db
    .select({
      id: projects.id,
      name: projects.name,
      revision: projects.revision,
      updatedAt: projects.updatedAt,
      deletedAt: projects.deletedAt,
    })
    .from(projects)
    .where(eq(projects.ownerId, ownerId))
    .orderBy(desc(projects.updatedAt), desc(projects.createdAt), projects.id)
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    revision: row.revision,
    updatedAt: row.updatedAt.getTime(),
    isDeleted: row.deletedAt !== null,
  }))
}

export async function getProject(
  db: ProjectsDb,
  ownerId: string,
  id: string,
): Promise<CloudProject | null> {
  if (!UUID.test(id) || ownerId === '') return null
  const rows = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, id),
        eq(projects.ownerId, ownerId),
        isNull(projects.deletedAt),
      ),
    )
  const row = rows.at(0)
  return row ? toCloud(row) : null
}

/**
 * Stores a project. `baseRevision` is the revision the write was made from: null for a project
 * the server has not seen. The write is accepted only when that is still the case, in one
 * statement, so two devices cannot both win. The plan goes through `parsePlan` first: what is
 * stored is always a document this app can read, at the current schema version.
 */
export async function putProject(
  db: ProjectsDb,
  ownerId: string,
  input: {
    id: string
    name: string
    plan: unknown
    baseRevision: number | null
  },
): Promise<PutResult> {
  const { baseRevision } = input
  const isRevision =
    baseRevision === null ||
    (Number.isInteger(baseRevision) &&
      baseRevision >= 1 &&
      baseRevision < 2 ** 31)
  if (!UUID.test(input.id) || ownerId === '' || !isRevision)
    return { ok: false, reason: 'invalid' }
  let plan: PlanDocument
  try {
    plan = parsePlan(input.plan)
  } catch (error) {
    if (error instanceof PlanParseError) return { ok: false, reason: 'invalid' }
    throw error
  }
  const json = JSON.stringify(plan)
  // Refused here as invalid, rather than left to fail in the database.
  if (UNSTORABLE_ESCAPE.test(json) || !isStorableText(input.name))
    return { ok: false, reason: 'invalid' }
  if (new TextEncoder().encode(json).length > MAX_PLAN_JSON_BYTES)
    return { ok: false, reason: 'too-large' }
  const name = cleanName(input.name) || DEFAULT_NAME
  const values = { name, plan, schemaVersion: plan.schemaVersion }

  if (baseRevision === null) {
    const [{ live }] = await db
      .select({ live: count() })
      .from(projects)
      .where(and(eq(projects.ownerId, ownerId), isNull(projects.deletedAt)))
    if (live >= MAX_PROJECTS_PER_OWNER) return { ok: false, reason: 'limit' }
    const inserted = await db
      .insert(projects)
      .values({ id: input.id, ownerId, ...values })
      .onConflictDoNothing()
      .returning()
    const created = inserted.at(0)
    if (created) return { ok: true, project: toCloud(created) }
    // The id is the owner's own deleted project (an editor that was still open saved it again):
    // it comes back, continuing its count of revisions. Someone else's row is never touched.
    const revived = await db
      .update(projects)
      .set({
        ...values,
        revision: sql`${projects.revision} + 1`,
        updatedAt: sql`now()`,
        deletedAt: null,
      })
      .where(
        and(
          eq(projects.id, input.id),
          eq(projects.ownerId, ownerId),
          isNotNull(projects.deletedAt),
        ),
      )
      .returning()
    const back = revived.at(0)
    if (back) return { ok: true, project: toCloud(back) }
  } else {
    const changed = await db
      .update(projects)
      .set({
        ...values,
        revision: sql`${projects.revision} + 1`,
        updatedAt: sql`now()`,
      })
      .where(
        and(
          eq(projects.id, input.id),
          eq(projects.ownerId, ownerId),
          eq(projects.revision, baseRevision),
          isNull(projects.deletedAt),
        ),
      )
      .returning()
    const updated = changed.at(0)
    if (updated) return { ok: true, project: toCloud(updated) }
  }

  // Not written: the project is at another revision, or it is not there for this user.
  const current = await getProject(db, ownerId, input.id)
  return current
    ? { ok: false, reason: 'conflict', current }
    : { ok: false, reason: 'not-found' }
}

/**
 * Deletes a project (hides it; a sweep removes it for good later), but only at the revision
 * the caller had: a project changed on another device since then is not deleted.
 */
export async function removeProject(
  db: ProjectsDb,
  ownerId: string,
  id: string,
  baseRevision: number,
): Promise<RemoveResult> {
  if (!UUID.test(id) || ownerId === '' || !Number.isInteger(baseRevision))
    return 'not-found'
  const removed = await db
    .update(projects)
    .set({ deletedAt: sql`now()`, revision: sql`${projects.revision} + 1` })
    .where(
      and(
        eq(projects.id, id),
        eq(projects.ownerId, ownerId),
        eq(projects.revision, baseRevision),
        isNull(projects.deletedAt),
      ),
    )
    .returning({ id: projects.id })
  if (removed.length > 0) return 'removed'
  return (await getProject(db, ownerId, id)) ? 'conflict' : 'not-found'
}

/**
 * Removes every project of an owner for good, deleted ones included: the account is being
 * closed. Resolves to how many rows went.
 */
export async function purgeProjects(
  db: ProjectsDb,
  ownerId: string,
): Promise<number> {
  if (ownerId === '') return 0
  const gone = await db
    .delete(projects)
    .where(eq(projects.ownerId, ownerId))
    .returning({ id: projects.id })
  return gone.length
}

/** The ids of the plan images the live projects of an owner point at. */
export async function referencedImageIds(
  db: ProjectsDb,
  ownerId: string,
): Promise<Set<string>> {
  if (ownerId === '') return new Set()
  const rows = await db
    .select({
      imageId: sql<string | null>`${projects.plan}->'underlay'->>'imageId'`,
    })
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), isNull(projects.deletedAt)))
  return new Set(
    rows.flatMap((row) => (row.imageId ? [row.imageId.toLowerCase()] : [])),
  )
}
