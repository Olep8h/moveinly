// The account's projects as the sync engine sees them, over the app's own server.
import { createServerFn } from '@tanstack/react-start'
import {
  answerProjectsRequest,
  projectsRequestSchema,
} from '#/server/projects/api'
import { getDb } from '#/server/db'
import { currentUserId } from '#/server/session'
import type { ProjectsRequest } from '#/server/projects/api'
import type { RemoteProjects } from './sync'

/** One endpoint for everything about an account's projects. Who is asking is decided on the server, per request. */
const projectsRequest = createServerFn({ method: 'POST' })
  .validator(projectsRequestSchema)
  .handler(async ({ data }) =>
    answerProjectsRequest(getDb(), await currentUserId(), data),
  )

/** Thrown when the server answered, but not with projects: the sync engine waits and tries again. */
export class RemoteUnavailableError extends Error {
  readonly reason: 'signed-out' | 'unavailable'
  constructor(reason: 'signed-out' | 'unavailable') {
    super(`The account's projects are not available: ${reason}`)
    this.name = 'RemoteUnavailableError'
    this.reason = reason
  }
}

async function ask<TAction extends ProjectsRequest['action']>(
  request: Extract<ProjectsRequest, { action: TAction }>,
) {
  const response = await projectsRequest({ data: request })
  if (response.status !== 'ok')
    throw new RemoteUnavailableError(response.status)
  if (response.action !== request.action)
    throw new Error('The server answered another question')
  return response as Extract<typeof response, { action: TAction }>
}

/** Removes every project of the signed-in account from the server, for good. Rejects when that could not be done. */
export async function purgeAccountProjects(): Promise<void> {
  await ask({ action: 'purge' })
}

export const remoteProjects: RemoteProjects = {
  list: async () => (await ask({ action: 'list' })).projects,
  get: async (id) => (await ask({ action: 'get', id })).project,
  put: async (input) => (await ask({ action: 'put', ...input })).result,
  remove: async (id, baseRevision) =>
    (await ask({ action: 'remove', id, baseRevision })).result,
}
