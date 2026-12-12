// The numbers of a generation of "Plan from a picture" (S2, `docs/plans/2026-12-07-plan-from-photo-s2-generation.md`).

/** The model and how it is asked (the chosen variant of the measurement). */
export const PLAN_DRAFT_MODEL = 'claude-opus-5-5'
export const PLAN_DRAFT_MAX_TOKENS = 16_000
export const PLAN_DRAFT_EFFORT = 'high'

/** What the whole sheet and its four enlarged quarters are called, in the order they are sent. */
export const TILE_ROLES = [
  'whole',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
] as const
export type TileRole = (typeof TILE_ROLES)[number]

/** The languages the model may write its notes in: the app's own; English when not said. */
export const DRAFT_LOCALES = ['en', 'cs'] as const
export type DraftLocale = (typeof DRAFT_LOCALES)[number]

export const TILE_MEDIA_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const
export type TileMediaType = (typeof TILE_MEDIA_TYPES)[number]

/**
 * Base64 characters: one tile, all five, and the body around them. The object holds a few copies
 * of the body while it reads and sends it (128 MB per isolate); five tiles of a real plan were
 * 3 MB in all (the live check of 2026-12-07).
 */
export const MAX_TILE_CHARS = 4 * 1024 * 1024
export const MAX_TILES_CHARS = 12 * 1024 * 1024
export const MAX_DRAFT_BODY_BYTES = MAX_TILES_CHARS + 64 * 1024
/** The model's own limit for one picture's side. */
export const MAX_PICTURE_SIDE = 8000

/** A generation still running after this long never finishes: it is lost and given back. */
export const STALE_AFTER_MS = 10 * 60 * 1000
/** The object's own watchdog, a minute after the sweep's limit. */
export const WATCHDOG_AFTER_MS = 11 * 60 * 1000
/** The call is given up after this long (the stream counts as broken). */
export const CALL_TIMEOUT_MS = 8 * 60 * 1000
/** An answer is kept this long, then its object removes everything it holds. */
export const DRAFT_KEPT_DAYS = 30
export const DAY_MS = 24 * 60 * 60 * 1000

/** The whole sheet and four quarters, each at most 4784 tokens, and the prompt (measurement). */
export const INPUT_ESTIMATE_TOKENS = 27_000

/** How many of an account's generations the list shows, newest first. */
export const DRAFT_LIST_LIMIT = 50

/**
 * A generation's row: `running` until the object finishes; then `done` (a draft, counted),
 * `failed` (counted, nothing usable), `refunded` (the model never started: given back) or `lost`
 * (never finished: given back by the sweep).
 */
export const GENERATION_STATUSES = [
  'running',
  'done',
  'failed',
  'refunded',
  'lost',
] as const
export type GenerationStatus = (typeof GENERATION_STATUSES)[number]
