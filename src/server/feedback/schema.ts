// What the feedback form may send, checked at the server's door. Pure (Zod only, nothing of the
// Workers runtime), so the form in the browser checks a message by the very same rules.
/** In the order the form shows them. */
export const FEEDBACK_TOPICS = [
  'country',
  'kind',
  'how',
  'bug',
  'other',
] as const
export type Topic = (typeof FEEDBACK_TOPICS)[number]
