// The Messages API request for one draft, as the measurement's chosen variant asked it: the five
// pictures, each after a line that places it, then the prompt (its notes in the person's language); Opus 5.5 at high effort with
// adaptive thinking, the draft's JSON schema as the structured output, streamed.
import { DRAFT_JSON_SCHEMA } from './draftJsonSchema'
import {
  PLAN_DRAFT_EFFORT,
  PLAN_DRAFT_MAX_TOKENS,
  PLAN_DRAFT_MODEL,
} from './limits'
import {
  DRAFT_INSTRUCTIONS,
  draftPrompt,
  sheetNote,
  tileCaption,
  wholeCaption,
} from './prompt'
import type { DraftInput, DraftTile } from './request'

const image = (tile: DraftTile) => ({
  type: 'image',
  source: { type: 'base64', media_type: tile.mediaType, data: tile.data },
})

/**
 * With `cacheInstructions` the instructions go first, as the system prompt, marked for the API's
 * prompt cache (5 minutes from the last use): the cache keeps a prefix, so what is the same for
 * everyone must stand before the pictures. Only they move; every word stays. Off until the
 * regression set has been run on it (`docs/plans/2026-12-17-plan-drafts-prompt-cache.md`).
 */
export function messageBody(
  input: DraftInput,
  { cacheInstructions = false }: { cacheInstructions?: boolean } = {},
) {
  const [whole, ...quarters] = input.tiles
  const content: Array<Record<string, unknown>> = [
    { type: 'text', text: wholeCaption(input.width, input.height) },
    image(whole),
  ]
  quarters.forEach((tile, i) => {
    content.push(
      {
        type: 'text',
        text: tileCaption(
          i,
          tile.role,
          tile.rect,
          tile.shown.width / tile.rect.width,
        ),
      },
      image(tile),
    )
  })
  content.push({
    type: 'text',
    text: (cacheInstructions ? sheetNote : draftPrompt)(
      input.width,
      input.height,
      input.locale,
    ),
  })
  return {
    model: PLAN_DRAFT_MODEL,
    max_tokens: PLAN_DRAFT_MAX_TOKENS,
    thinking: { type: 'adaptive' },
    output_config: {
      effort: PLAN_DRAFT_EFFORT,
      format: { type: 'json_schema', schema: DRAFT_JSON_SCHEMA },
    },
    stream: true,
    ...(cacheInstructions && {
      system: [
        {
          type: 'text',
          text: DRAFT_INSTRUCTIONS,
          cache_control: { type: 'ephemeral' },
        },
      ],
    }),
    messages: [{ role: 'user', content }],
  }
}
