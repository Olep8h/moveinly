// Whether the person was asked in this browser session to move projects of nobody into their
// account. "Not now" is not asked again until the next browser session (not on every page).
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md

const KEY = 'moveinly:move-asked'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

/** False also where storage is blocked: asking again loses nothing. */
export function wasMoveAsked(storage: KeyValueStorage): boolean {
  try {
    return storage.getItem(KEY) !== null
  } catch {
    return false
  }
}

/** Never throws. */
export function markMoveAsked(storage: KeyValueStorage): void {
  try {
    storage.setItem(KEY, '1')
  } catch {
    // Blocked storage: the question comes back with the next page.
  }
}
