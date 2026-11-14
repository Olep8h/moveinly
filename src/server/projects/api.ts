// What the browser may ask of the projects of an account, and the checks every request goes
// through: who is asking, and whether what was sent has the right shape. The store behind it
// (`store.ts`) does the rest. No HTTP here: a server function hands the request over.
import { z } from 'zod'
import {
  getProject,
  listProjects,
  purgeProjects,
  putProject,
  removeProject,
} from './store'
import type {
  CloudProject,
  CloudProjectSummary,
  ProjectsDb,
  PutResult,
  RemoveResult,
} from './store'

const projectId = z.string().uuid()
const revision = z.number().int().min(1)
/**
 * The account the browser thinks it is acting for. The server decides who is asking from the
 * session, per request; when the two differ (someone else signed in, in another tab), nothing
 * is done: one account's projects must never be read or written under another's name.
 */
const asked = { ownerId: z.string().min(1).max(200) }

export const projectsRequestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list'), ...asked }),
  z.strictObject({ action: z.literal('get'), id: projectId, ...asked }),
  z.strictObject({
    action: z.literal('put'),
    ...asked,
    id: projectId,
    name: z.string().max(500),
    // The plan is checked by the store, with the same code the browser uses.
    plan: z.unknown(),
    baseRevision: revision.nullable(),
  }),
  z.strictObject({
    action: z.literal('remove'),
    ...asked,
    id: projectId,
    baseRevision: revision,
  }),
  /** Everything of the account, for good: the first half of closing it. */
  z.strictObject({ action: z.literal('purge'), ...asked }),
])

export type ProjectsRequest = z.infer<typeof projectsRequestSchema>

export type ProjectsResponse =
  /** Nobody is signed in, or the session has run out. */
  | { status: 'signed-out' }
  /** The server has no database to talk to (not configured yet, or unreachable). */
  | { status: 'unavailable' }
  /** Somebody is signed in, but not the account the request was made for. */
  | { status: 'other-user' }
  | { status: 'ok'; action: 'list'; projects: CloudProjectSummary[] }
  | { status: 'ok'; action: 'get'; project: CloudProject | null }
  | { status: 'ok'; action: 'put'; result: PutResult }
  | { status: 'ok'; action: 'remove'; result: RemoveResult }
  | { status: 'ok'; action: 'purge'; removed: number }

/**
 * Answers one request about the projects of the signed-in user. `userId` is null when nobody
 * is signed in, `db` when there is no database: both are answers, not errors, so that the
 * browser can tell them from a broken connection.
 */
export async function answerProjectsRequest(
  db: ProjectsDb | null,
  userId: string | null,
  request: ProjectsRequest,
): Promise<ProjectsResponse> {
  if (userId === null || userId === '') return { status: 'signed-out' }
  if (userId !== request.ownerId) return { status: 'other-user' }
  if (db === null) return { status: 'unavailable' }
  try {
    return await act(db, userId, request)
  } catch {
    // A failing database is "not now", and its message (the query, its values) stays here.
    return { status: 'unavailable' }
  }
}

async function act(
  db: ProjectsDb,
  userId: string,
  request: ProjectsRequest,
): Promise<ProjectsResponse> {
  switch (request.action) {
    case 'list':
      return {
        status: 'ok',
        action: 'list',
        projects: await listProjects(db, userId),
      }
    case 'get':
      return {
        status: 'ok',
        action: 'get',
        project: await getProject(db, userId, request.id),
      }
    case 'put':
      return {
        status: 'ok',
        action: 'put',
        result: await putProject(db, userId, {
          id: request.id,
          name: request.name,
          plan: request.plan,
          baseRevision: request.baseRevision,
        }),
      }
    case 'purge':
      return {
        status: 'ok',
        action: 'purge',
        removed: await purgeProjects(db, userId),
      }
    case 'remove':
      return {
        status: 'ok',
        action: 'remove',
        result: await removeProject(
          db,
          userId,
          request.id,
          request.baseRevision,
        ),
      }
  }
}
