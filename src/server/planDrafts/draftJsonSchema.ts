// The draft's JSON schema for the model's structured output, committed so the Worker needs no
// SDK; `draftJsonSchema.test.ts` holds it to `zodOutputFormat(draftSchema)`.
import schema from './draftJsonSchema.json'

export const DRAFT_JSON_SCHEMA: Readonly<Record<string, unknown>> = schema
