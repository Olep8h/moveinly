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

export const projectsRequestSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('get'), id: projectId }),
  z.strictObject({
    action: z.literal('put'),
    id: projectId,
    name: z.string().max(500),
    // The plan is checked by the store, with the same code the browser uses.
    plan: z.unknown(),
    baseRevision: revision.nullable(),
  }),
  z.strictObject({
    action: z.literal('remove'),
    id: projectId,
    baseRevision: revision,
  }),
  /** Everything of the account, for good: the first half of closing it. */
  z.strictObject({ action: z.literal('purge') }),
])

export type ProjectsRequest = z.infer<typeof projectsRequestSchema>

export type ProjectsResponse =
  /** Nobody is signed in, or the session has run out. */
  | { status: 'signed-out' }
  /** The server has no database to talk to (not configured yet, or unreachable). */
  | { status: 'unavailable' }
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
  if (db === null) return { status: 'unavailable' }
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
