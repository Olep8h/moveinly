// The account's projects as the sync engine sees them, over the app's own server.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  answerProjectsRequest,
  projectsRequestSchema,
} from '#/server/projects/api'
import { getDb } from '#/server/db'
import { imagePrefix } from '#/server/images/api'
import { imageStorage } from '#/server/images/storage'
import { currentUserId } from '#/server/session'
import type { ProjectsRequest } from '#/server/projects/api'
import type { RemoteProjects } from './sync'

/** One endpoint for everything about an account's projects. Who is asking is decided on the server, per request. */
/**
 * Goes up when pages that speak the older way must no longer write: a tab still running an old
 * version of the app is then refused, and stays "not sent" until it is reloaded.
 * 2: plans travel with the reference to their plan image (version 1 sent them without).
 * 3: plans carry products (schema version 5); a page that does not know them would drop them.
 * 4: schema version 6 (what stands on what, locks): a page that does not know them would drop them.
 * 5: schema version 7 (a catalogue product's palette and materials): the same.
 * 6: schema version 8 (the shown part of a plan image): the same.
 */
export const SYNC_PROTOCOL = 6

const projectsRequest = createServerFn({ method: 'POST' })
  .validator(
    z.strictObject({
      protocol: z.literal(SYNC_PROTOCOL),
      request: projectsRequestSchema,
    }),
  )
  .handler(async ({ data: { request: data } }) => {
    const userId = await currentUserId()
    const response = await answerProjectsRequest(getDb(), userId, data)
    // Closing an account takes its plan images too. If they cannot be removed now, the purge
    // has not happened as far as the browser is concerned: it asks again.
    if (response.status === 'ok' && response.action === 'purge' && userId) {
      try {
        await imageStorage()?.removeAll(imagePrefix(userId))
      } catch {
        return { status: 'unavailable' as const }
      }
    }
    return response
  })

/** Thrown when the server answered, but not with projects: the sync engine waits and tries again. */
export class RemoteUnavailableError extends Error {
  readonly reason: 'signed-out' | 'unavailable' | 'other-user'
  constructor(reason: 'signed-out' | 'unavailable' | 'other-user') {
    super(`The account's projects are not available: ${reason}`)
    this.name = 'RemoteUnavailableError'
    this.reason = reason
  }
}

type Asked<TAction extends ProjectsRequest['action']> = Omit<
  Extract<ProjectsRequest, { action: TAction }>,
  'ownerId'
>

/**
 * The projects of one account, over the app's server. Every request names that account: when
 * someone else has signed in meanwhile, the server does nothing and the call rejects.
 */
export function remoteProjectsOf(ownerId: string) {
  const ask = async <TAction extends ProjectsRequest['action']>(
    request: Asked<TAction> & { action: TAction },
  ) => {
    const response = await projectsRequest({
      data: {
        protocol: SYNC_PROTOCOL,
        request: { ...request, ownerId } as ProjectsRequest,
      },
    })
    if (response.status !== 'ok')
      throw new RemoteUnavailableError(response.status)
    if (response.action !== request.action)
      throw new Error('The server answered another question')
    return response as Extract<typeof response, { action: TAction }>
  }
  const remote: RemoteProjects = {
    list: async () => (await ask({ action: 'list' })).projects,
    get: async (id) => (await ask({ action: 'get', id })).project,
    put: async (input) => (await ask({ action: 'put', ...input })).result,
    remove: async (id, baseRevision) =>
      (await ask({ action: 'remove', id, baseRevision })).result,
  }
  return {
    remote,
    /** Removes every project of the account from the server, for good. Rejects when that could not be done. */
    purge: async () => {
      await ask({ action: 'purge' })
    },
  }
}
