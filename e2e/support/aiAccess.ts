import type { Route } from '@playwright/test'

/** The account's own access, as `/api/ai-access` answers it. */
export interface AiAccessAnswer {
  state: 'requested' | 'approved' | 'rejected' | 'revoked'
  granted: number
  used: number
  requestedAt: string
}

/** What the stand-in holds for the signed-in account, and what the page sent it. */
export interface AiAccessState {
  access: AiAccessAnswer | null
  /** The notes of the requests the page sent, in order (`null`: none). */
  requested: Array<string | null>
  removed: number
}

/**
 * Stands in for `/api/ai-access`: GET the state, POST a request (only the first one changes
 * anything, as on the server), DELETE (closing the account). Only a signed-in page asks (the
 * account page of a test with its own sign-in too), so it always answers.
 */
export function answerAiAccess(route: Route, state: AiAccessState) {
  const request = route.request()
  const method = request.method()
  if (method === 'POST') {
    const body = request.postDataJSON() as { note?: string } | null
    state.requested.push(body?.note ?? null)
    state.access ??= {
      state: 'requested',
      granted: 0,
      used: 0,
      requestedAt: new Date().toISOString(),
    }
  }
  if (method === 'DELETE') {
    state.removed++
    state.access = null
    return route.fulfill({
      json: { status: 'ok', removed: { access: 1, generations: 0 } },
    })
  }
  return route.fulfill({ json: { status: 'ok', access: state.access } })
}
