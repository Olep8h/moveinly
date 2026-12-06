// What the owner's access-request page shows: money, the actions a state allows, the number typed.
// Pure.
import {
  MAX_ATTEMPTS_PER_ACTION,
  MICRO_USD_PER_USD,
} from '#/server/aiAccess/limits'
import type { AiAccessStatus } from '#/server/aiAccess/limits'

/** Dollars with cents, as the locale writes them: `12.35`, `12,35`. */
export const usdOf = (microUsd: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(microUsd / MICRO_USD_PER_USD)

/** What the owner can do with an account in this state (the server allows the same). */
export function actionsFor(state: AiAccessStatus) {
  return {
    /** With a number; also again for a rejected or revoked account. */
    approve: state !== 'approved',
    reject: state === 'requested',
    add: state === 'approved',
    revoke: state === 'approved',
  }
}

/** The number typed: a whole number from 1 to 50, else null. */
export function countOf(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const count = Number(trimmed)
  return count >= 1 && count <= MAX_ATTEMPTS_PER_ACTION ? count : null
}
