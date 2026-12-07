import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { describe, expect, it } from 'vitest'
import { draftSchema } from '#/domain'
import { DRAFT_JSON_SCHEMA } from './draftJsonSchema'

// The Worker sends the committed schema (no SDK there); the SDK, a dev dependency, says what it
// must be. When the draft's Zod schema changes, regenerate the file:
//   pnpm exec tsx scripts/plan-drafts/json-schema.ts
describe('draftJsonSchema.json', () => {
  it('is what the SDK makes of draftSchema', () => {
    expect(DRAFT_JSON_SCHEMA).toEqual(zodOutputFormat(draftSchema).schema)
  })
})
