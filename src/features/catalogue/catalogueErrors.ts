// What the panel and the page say when the catalogue gives no results: one plain sentence per
// reason, and whether asking again can help (a busy minute, a server that was not there).
import { m } from '#/paraglide/messages'
import type { CatalogueUnavailableReason } from './remote'

const MESSAGES: Record<CatalogueUnavailableReason, () => string> = {
  'signed-out': m.catalogue_error_signed_out,
  'other-user': m.catalogue_error_other_user,
  'too-many': m.catalogue_error_too_many,
  invalid: m.catalogue_error_invalid,
  unavailable: m.catalogue_error_unavailable,
  'not-found': m.catalogue_error_not_found,
}

/** The sentence for a reason, in the current language. */
export function errorMessageOf(reason: CatalogueUnavailableReason): string {
  return MESSAGES[reason]()
}

/** True when the same search may well succeed if asked again. */
export function canRetry(reason: CatalogueUnavailableReason): boolean {
  return reason === 'too-many' || reason === 'unavailable'
}
