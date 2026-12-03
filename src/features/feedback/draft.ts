// The feedback form's fields as the person fills them in, checked in the browser by the server's
// own rules (`feedbackSchemaFor`), so a refusal is said next to the field before anything is sent.
import {
  MAX_SCREENSHOT_BYTES,
  SCREENSHOT_TYPES,
  feedbackSchemaFor,
} from '#/server/feedback/schema'
import type { FeedbackData, Topic } from '#/server/feedback/schema'
import type { SentData } from './sentContext'

export interface FeedbackDraft {
  topic: Topic | null
  /** ISO code, or '' when none is chosen. */
  country: string
  shops: string
  message: string
  replyEmail: string
}

export type DraftField =
  'topic' | 'country' | 'shops' | 'message' | 'replyEmail'
export type FieldError = 'missing' | 'too-long' | 'not-an-address'
export type DraftErrors = Partial<Record<DraftField, FieldError>>

/** The fields in the order the form shows them: the first with an error takes the focus. */
export const DRAFT_FIELDS: readonly DraftField[] = [
  'topic',
  'country',
  'shops',
  'message',
  'replyEmail',
]

export const emptyDraft = (): FeedbackDraft => ({
  topic: null,
  country: '',
  shops: '',
  message: '',
  replyEmail: '',
})

export type Validation =
  { ok: true; data: FeedbackData } | { ok: false; errors: DraftErrors }

/** The message as the server will take it from an account or a guest, or what is wrong with it. */
export function validateFeedback(
  draft: FeedbackDraft,
  sent: SentData,
  who: 'account' | 'guest',
): Validation {
  const parsed = feedbackSchemaFor(who).safeParse({
    ...sent,
    topic: draft.topic ?? undefined,
    country: draft.country,
    shops: draft.shops,
    message: draft.message,
    replyEmail: draft.replyEmail,
  })
  if (parsed.success) return { ok: true, data: withoutAbsent(parsed.data) }
  const errors: DraftErrors = {}
  for (const issue of parsed.error.issues) {
    const field = issue.path[0]
    if (!isDraftField(field) || errors[field] !== undefined) continue
    errors[field] =
      issue.code === 'too_big'
        ? 'too-long'
        : field === 'replyEmail' && issue.code === 'invalid_format'
          ? 'not-an-address'
          : 'missing'
  }
  return { ok: false, errors }
}

const isDraftField = (field: unknown): field is DraftField =>
  typeof field === 'string' &&
  (DRAFT_FIELDS as readonly string[]).includes(field)

/** The fields with a value: an absent one is not sent at all. */
function withoutAbsent(data: FeedbackData): FeedbackData {
  const { country, shops, replyEmail, ...rest } = data
  return {
    ...rest,
    ...(country === undefined ? {} : { country }),
    ...(shops === undefined ? {} : { shops }),
    ...(replyEmail === undefined ? {} : { replyEmail }),
  }
}

export type ScreenshotCheck = 'ok' | 'wrong-type' | 'too-large'

/** What the browser can tell of a picture before sending it (the server reads its first bytes too). */
export function checkScreenshot(file: {
  type: string
  size: number
}): ScreenshotCheck {
  if (!(SCREENSHOT_TYPES as readonly string[]).includes(file.type))
    return 'wrong-type'
  return file.size > MAX_SCREENSHOT_BYTES ? 'too-large' : 'ok'
}
