# Prompt caching for "Plan from a picture"

2026-12-17. Built on `feat/plan-drafts-prompt-cache`, **off by default** (`PLAN_DRAFTS_CACHE`), not merged.
No call to the API was made: the tests run on made-up streams, the numbers come from the ledger of earlier measurements.

## What it saves

| | per recognition |
|---|---|
| Cost now (12 plans, 2026-12-12, the product's request): 25 770 tokens in, 3 880 out | 0.181 USD |
| of it the pictures (about 23 500 tokens) | 0.094 USD |
| of it the answer | 0.078 USD |
| of it the instructions and the schema, the only part shared by everyone (about 2 300 tokens, an estimate) | 0.009 USD |
| **A hit saves** (0.20 instead of 4 USD a million) | **0.0087 USD, 4.8 %** |
| A miss costs more (a write is 5 USD a million) | 0.0023 USD, 1.3 % |

- The cache lives 5 minutes from the start of the last request. Below about 21 % of hits it costs more than it saves.
  That is about 3 recognitions an hour, steadily. There are far fewer today, so **turned on now it would cost slightly more**.
- The most it can give under the month's cap of 85 USD (about 470 recognitions): 4 USD a month.
- The one-hour cache writes at 8 USD a million: worse at our numbers (break-even at 51 % of hits).
- Time: the pictures and the thinking take the time; no difference a person would see is expected (not measured).

Not built: caching the pictures too. It would save 0.10 USD only when the same person sends the same picture again
within 5 minutes, and cost 0.026 USD more every other time.

Where the money is: the pictures are half of the cost, the answer 43 %. Fewer or smaller quarters, or a lower effort,
would save 10-30 %, each with a run of the regression set.

## What is built

- The cache keeps a prefix, and today the pictures come first, so nothing can be shared. With the switch on, the
  instructions go first, as the system prompt (`DRAFT_INSTRUCTIONS`, marked `cache_control`), and after the pictures
  stays only what belongs to the sheet: its size and the language of the notes (`sheetNote`). Every word is kept, only the order changes.
- The switch: the Worker variable `PLAN_DRAFTS_CACHE` (`off` in both environments). Off, the request is the same to the letter.
- A cache read is now counted at 0.05 of the input price (Opus 5.5; it was 0.1, with no effect so far: nothing was cached).
- The log of attempts counts cached tokens as input too; Workers Logs show `cacheReadTokens` of every run.
- `run.ts --cached` asks in exactly this form, for the regression set.

## Before it is turned on

The order of the prompt changes, so the regression set of 11 plans comes first (owner's rule; about 2 USD):

```
pnpm tsx --env-file=.env.measure.local scripts/measure/plans/run.ts <dataset> --stage=<n> --model=claude-opus-5-5 --effort=high --prompt=A --input=picture --tiles --tile-cap=none --cached --budget=2.5
pnpm tsx scripts/measure/plans/score.ts <dataset> --stage=<n>
```

Then `PLAN_DRAFTS_CACHE` to `on` on the preview, two recognitions within 5 minutes, and `cacheReadTokens` above 0 for the second.

**Recommendation:** merge it switched off (the price fix is worth having), run the regression set when there are
3 or more recognitions an hour.

Sources (read 2026-12-17): [prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) (prices, 512 tokens at least, the lifetime),
[structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) (the schema is an added system prompt; changing it empties the cache).
