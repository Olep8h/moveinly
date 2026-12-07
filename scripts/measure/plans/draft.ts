// The draft schema lives in the domain (`src/domain/draft/schema.ts`), shared by the product and
// this regression set. Answers of S0 (before the warning codes and the outline) are read through
// `readDraft`, which gives their free-text warnings the code `other` and no outline.
import { z } from 'zod'
import { draftSchema } from '#/domain'
import type { Draft } from '#/domain'

export { draftSchema }
export type { Draft }

const legacyWarnings = z.array(z.string())

/** A stored answer's draft, in today's schema; null when it is none or not a draft at all. */
export function readDraft(raw: unknown): Draft | null {
  if (raw === null || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const old = legacyWarnings.safeParse(record.warnings)
  const upgraded = {
    outline: null,
    ...record,
    warnings: old.success
      ? old.data.map((text) => ({ code: 'other', room: null, text }))
      : record.warnings,
  }
  const parsed = draftSchema.safeParse(upgraded)
  return parsed.success ? parsed.data : null
}
