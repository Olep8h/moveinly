// The numbers of "Plan from a picture (beta)" access (S1, owner's answers of 2026-12-06). S1 only
// shows the monthly cap; S2 enforces it before every call to the model.

/** The access states of an account (`ai_access.status`). */
export const AI_ACCESS_STATUSES = [
  'requested',
  'approved',
  'rejected',
  'revoked',
] as const
export type AiAccessStatus = (typeof AI_ACCESS_STATUSES)[number]

/** Our own cap of generations a month (Q4: A): above it the feature is "temporarily unavailable". */
export const AI_MONTHLY_CAP_USD = 85
/** Costs are stored in millionths of a dollar. */
export const MICRO_USD_PER_USD = 1_000_000
export const AI_MONTHLY_CAP_MICRO_USD = AI_MONTHLY_CAP_USD * MICRO_USD_PER_USD

/** What the owner's page offers to approve with. */
export const DEFAULT_ATTEMPTS = 5
/** Attempts given or added by one action of the owner, at most. */
export const MAX_ATTEMPTS_PER_ACTION = 50
/** A request's note, after trimming. */
export const MAX_NOTE_LENGTH = 500

/** The owner's list: waiting requests (the default), approved accounts, or all. */
export const AI_REQUEST_FILTERS = ['waiting', 'approved', 'all'] as const
export type AiRequestFilter = (typeof AI_REQUEST_FILTERS)[number]
/** What the owner can do with an account's access. */
export const AI_REQUEST_ACTIONS = [
  'approve',
  'reject',
  'add',
  'revoke',
] as const
export type AiRequestAction = (typeof AI_REQUEST_ACTIONS)[number]
