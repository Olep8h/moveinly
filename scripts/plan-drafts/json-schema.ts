// Writes `src/server/planDrafts/draftJsonSchema.json`: the structured output format the Worker
// sends, as the SDK makes it of `draftSchema`. A unit test fails while the two differ.
//   pnpm exec tsx scripts/plan-drafts/json-schema.ts
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { writeFileSync } from 'node:fs'
import { draftSchema } from '#/domain'

writeFileSync(
  new URL('../../src/server/planDrafts/draftJsonSchema.json', import.meta.url),
  `${JSON.stringify(zodOutputFormat(draftSchema).schema, null, 2)}\n`,
)
