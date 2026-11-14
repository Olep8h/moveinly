// Projects of signed-in users in Postgres. Plain functions over a database and the id of the
// user who asks: no HTTP and no sign-in here. Every function looks only at that user's projects;
// someone else's project is indistinguishable from one that does not exist.
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm'
import { PlanParseError, parsePlan } from '#/domain'
import { projects } from '#/db/schema'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import type { PlanDocument } from '#/domain'
import type { ProjectRow } from '#/db/schema'

/** Any Drizzle Postgres database: Neon over HTTP on the server, PGlite in tests. */
export type ProjectsDb = PgDatabase<PgQueryResultHKT, Record<string, unknown>>

/** An account holds at most this many projects. A technical ceiling, not a pricing plan. */
export const MAX_PROJECTS_PER_OWNER = 50
/** A plan document may be this long as JSON (characters). A large flat with furniture is a few hundred kilobytes. */
export const MAX_PLAN_JSON_LENGTH = 2_000_000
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

/** Live projects of an owner, the most recently changed first. */
export async function listProjects(
  db: ProjectsDb,
  ownerId: string,
): Promise<CloudProject[]> {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.ownerId, ownerId), isNull(projects.deletedAt)))
    .orderBy(desc(projects.updatedAt), desc(projects.createdAt))
  return rows.map(toCloud)
}

export async function getProject(
  db: ProjectsDb,
  ownerId: string,
  id: string,
): Promise<CloudProject | null> {
  if (!UUID.test(id)) return null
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
  if (!UUID.test(input.id)) return { ok: false, reason: 'invalid' }
  let plan: PlanDocument
  try {
    plan = parsePlan(input.plan)
  } catch (error) {
    if (error instanceof PlanParseError) return { ok: false, reason: 'invalid' }
    throw error
  }
  if (JSON.stringify(plan).length > MAX_PLAN_JSON_LENGTH)
    return { ok: false, reason: 'too-large' }
  const name = cleanName(input.name) || DEFAULT_NAME
  const values = { name, plan, schemaVersion: plan.schemaVersion }

  if (input.baseRevision === null) {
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
          eq(projects.revision, input.baseRevision),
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

/** Renames a project. False for a blank name, or a project that is not there for this user. */
export async function renameProject(
  db: ProjectsDb,
  ownerId: string,
  id: string,
  name: string,
): Promise<boolean> {
  const cleaned = cleanName(name)
  if (cleaned === '' || !UUID.test(id)) return false
  const renamed = await db
    .update(projects)
    .set({ name: cleaned, revision: sql`${projects.revision} + 1` })
    .where(
      and(
        eq(projects.id, id),
        eq(projects.ownerId, ownerId),
        isNull(projects.deletedAt),
      ),
    )
    .returning({ id: projects.id })
  return renamed.length > 0
}

/** Hides a project. It stays in the table until a sweep removes it for good. */
export async function removeProject(
  db: ProjectsDb,
  ownerId: string,
  id: string,
): Promise<boolean> {
  if (!UUID.test(id)) return false
  const removed = await db
    .update(projects)
    .set({ deletedAt: sql`now()` })
    .where(
      and(
        eq(projects.id, id),
        eq(projects.ownerId, ownerId),
        isNull(projects.deletedAt),
      ),
    )
    .returning({ id: projects.id })
  return removed.length > 0
}
