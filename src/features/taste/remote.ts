// The taste profile of one account, over the app's own server (`/api/taste`).
import { track } from '#/features/events/track'
import type { TasteAnswers } from '#/domain'
import type { StoredTaste } from '#/server/taste/store'

export type TasteUnavailableReason = 'signed-out' | 'other-user' | 'unavailable'

/** The server answered, but not with the profile (or did not answer at all). */
export class TasteUnavailableError extends Error {
  readonly reason: TasteUnavailableReason
  constructor(reason: TasteUnavailableReason) {
    super(`The taste profile is not available: ${reason}`)
    this.name = 'TasteUnavailableError'
    this.reason = reason
  }
}

interface Answer {
  status?: unknown
  taste?: StoredTaste | null
}

/**
 * The profile of one account. Every request names that account: when someone else has signed
 * in meanwhile, the server does nothing and the call rejects with `other-user`.
 */
export function tasteOf(ownerId: string) {
  const ask = async (
    method: 'GET' | 'PUT' | 'DELETE',
    body?: unknown,
    signal?: AbortSignal,
  ) => {
    let response: Response
    try {
      response = await fetch('/api/taste', {
        method,
        signal,
        // A correction made just before leaving the page still gets there.
        keepalive: method === 'PUT',
        credentials: 'same-origin',
        headers: {
          'x-owner-id': ownerId,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new TasteUnavailableError('unavailable')
    }
    if (response.status === 400) throw new Error('invalid')
    if (response.status === 401) throw new TasteUnavailableError('signed-out')
    if (response.status === 409) throw new TasteUnavailableError('other-user')
    if (!response.ok) throw new TasteUnavailableError('unavailable')
    const json = (await response.json()) as Answer
    if (json.status !== 'ok') throw new TasteUnavailableError('unavailable')
    return json
  }

  return {
    async get(): Promise<StoredTaste | null> {
      return (await ask('GET')).taste ?? null
    },
    /** `signal` calls the request off. */
    async save(
      answers: TasteAnswers,
      signal?: AbortSignal,
    ): Promise<StoredTaste> {
      const { taste } = await ask('PUT', { answers }, signal)
      if (!taste) throw new TasteUnavailableError('unavailable')
      // Every way a quiz reaches the account (the quiz itself, a result kept through a sign-in).
      track('quiz_done')
      return taste
    },
    async remove(): Promise<void> {
      await ask('DELETE')
    },
  }
}
