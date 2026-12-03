// The owner's feedback filters live in the page's address, so a reload or a link keeps them.
// Pure: a value edited by hand falls back to its default, never an error page.
import { z } from 'zod'
import { FEEDBACK_TOPICS } from '#/server/feedback/schema'
import type { Topic } from '#/server/feedback/schema'

export type FeedbackState = 'new' | 'done' | 'all'
export const FEEDBACK_STATES: readonly FeedbackState[] = ['new', 'all', 'done']

export interface AdminSearch {
  topic: Topic | undefined
  /** ISO 3166-1 alpha-2, upper case. */
  country: string | undefined
  state: FeedbackState
}

const searchSchema = z.object({
  topic: z.enum(FEEDBACK_TOPICS).optional().catch(undefined),
  country: z
    .string()
    .regex(/^[A-Za-z]{2}$/)
    .transform((code) => code.toUpperCase())
    .optional()
    .catch(undefined),
  state: z.enum(['new', 'done', 'all']).default('new').catch('new'),
})

/** Every key is set (also to undefined): the root route passes the raw search on. */
export function adminSearchOf(search: Record<string, unknown>): AdminSearch {
  const { topic, country, state } = searchSchema.parse(search)
  return { topic, country, state }
}
