// What an answer of the API that is not 200 means. None of them counts against the person's
// attempts (S1, Q3: the model never started): the API is overloaded or down, limits us (rate,
// the Console's spend limit), or refused our request (our failure). The code is kept on the row.
import { z } from 'zod'

export interface NotStarted {
  counted: false
  reason: 'unavailable'
  /** Why, for the row and the logs; never shown as it is. */
  error: string
}

const errorBody = z.object({
  error: z.object({ type: z.string(), message: z.string().optional() }),
})

/** The Console's limits of usage or spend answer 400 with words to that effect. */
const SPEND_LIMIT =
  /usage limit|spend limit|spending limit|credit balance|billing/i

export function outcomeOf(status: number, body: string): NotStarted {
  return { counted: false, reason: 'unavailable', error: errorOf(status, body) }
}

function errorOf(status: number, body: string): string {
  if (status === 429) return 'rate-limited'
  if (status === 529) return 'overloaded'
  if (status >= 500) return 'server'
  if (status === 401 || status === 403) return 'auth'
  const parsed = errorBody.safeParse(safeJson(body))
  if (
    status === 400 &&
    parsed.success &&
    SPEND_LIMIT.test(parsed.data.error.message ?? '')
  )
    return 'spend-limit'
  if (status === 400 || status === 404 || status === 413)
    return 'invalid-request'
  return `http-${status}`
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}
