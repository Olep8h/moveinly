// What the feedback form may send, checked at the server's door. Pure (Zod only, nothing of the
// Workers runtime), so the form in the browser can check a message by the very same rules.
import { z } from 'zod'

/** In the order the form shows them. */
export const FEEDBACK_TOPICS = [
  'country',
  'kind',
  'how',
  'bug',
  'other',
] as const
export type Topic = (typeof FEEDBACK_TOPICS)[number]

export const MAX_MESSAGE_LENGTH = 4000
export const MAX_SHOPS_LENGTH = 300
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024
export const SCREENSHOT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
] as const

/** An empty field is the same as no field. */
const blankIsAbsent = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(blankIsAbsent, schema.optional())

/**
 * The `data` part of a message. A country (ISO 3166-1 alpha-2) and shops belong to the topic
 * `country` only: with another topic they are dropped, so a field the form left filled in after
 * a change of topic is not kept.
 */
export const feedbackSchema = z
  .strictObject({
    topic: z.enum(FEEDBACK_TOPICS),
    country: optional(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{2}$/),
    ),
    shops: optional(z.string().trim().max(MAX_SHOPS_LENGTH)),
    message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    replyEmail: optional(z.string().trim().max(254).pipe(z.email())),
    /** The page's path, without its search or hash. */
    page: z
      .string()
      .max(500)
      .regex(/^\/[^?#\s]*$/),
    locale: z.enum(['en', 'cs']),
    width: z.int().min(0).max(100_000),
    height: z.int().min(0).max(100_000),
    dpr: z.number().positive().max(16),
    build: z.string().trim().min(1).max(64),
  })
  .superRefine((data, context) => {
    if (data.topic === 'country' && data.country === undefined)
      context.addIssue({
        code: 'custom',
        path: ['country'],
        message: 'A country is needed for this topic',
      })
  })
  .transform((data) =>
    data.topic === 'country'
      ? data
      : { ...data, country: undefined, shops: undefined },
  )

export type FeedbackInput = z.input<typeof feedbackSchema>
export type FeedbackData = z.output<typeof feedbackSchema>

/** A guest has no account to answer to: the reply address is required. */
export const guestFeedbackSchema = feedbackSchema.superRefine(
  (data, context) => {
    if (data.replyEmail === undefined)
      context.addIssue({
        code: 'custom',
        path: ['replyEmail'],
        message: 'A reply address is needed without an account',
      })
  },
)

/** The rules for whoever sends it: an account, or a guest. */
export const feedbackSchemaFor = (who: 'account' | 'guest') =>
  who === 'guest' ? guestFeedbackSchema : feedbackSchema
