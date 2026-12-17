// The "Getting started" list's flags of one account, over the app's own server
// (`/api/account/getting-started`). Every request names the account it is for.
import { z } from 'zod'

export interface GettingStartedFlags {
  dismissed: boolean
  choseFromCatalogue: boolean
  /** The editor's first-run tour was seen; undefined while the account has not said. */
  tourSeen?: boolean
}

export interface FlagsToTurnOn {
  dismissed?: true
  choseFromCatalogue?: true
  tourSeen?: true
}

const answerSchema = z.object({
  status: z.literal('ok'),
  dismissed: z.boolean(),
  choseFromCatalogue: z.boolean(),
  tourSeen: z.boolean().optional(),
})

/** The flags of `ownerId`'s account. The calls reject when the server says no, or does not answer. */
export function gettingStartedOf(ownerId: string) {
  const ask = async (
    method: 'GET' | 'PUT',
    body?: FlagsToTurnOn,
  ): Promise<GettingStartedFlags> => {
    const response = await fetch('/api/account/getting-started', {
      method,
      credentials: 'same-origin',
      headers: {
        'x-owner-id': ownerId,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`getting started: ${response.status}`)
    const { dismissed, choseFromCatalogue, tourSeen } = answerSchema.parse(
      await response.json(),
    )
    return { dismissed, choseFromCatalogue, tourSeen }
  }
  return {
    get: () => ask('GET'),
    /** Turns the flags given on (a flag is never turned off). */
    turnOn: (flags: FlagsToTurnOn) => ask('PUT', flags),
  }
}

/** Query key of an account's flags. */
export const GETTING_STARTED_QUERY_KEY = (ownerId: string) =>
  ['getting-started', ownerId] as const
