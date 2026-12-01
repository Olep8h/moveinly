// Choices about the editor's panel that last for the visit (the browser tab's session): whether
// "More" in the item card is open, whether the panel is shown on a narrow screen. Kept in
// `sessionStorage`, which may be missing or refuse: then the default holds and nothing breaks.

/** What is used of `sessionStorage`. */
export type FlagStorage = Pick<Storage, 'getItem' | 'setItem'>

export const PANEL_FLAGS = {
  /** "More" in the item card is open. */
  itemMore: 'moveinly:editor:item-more',
  /** The right panel is shown below 1024 px (above it, it always is). */
  panelOpen: 'moveinly:editor:panel-open',
} as const

export type PanelFlag = (typeof PANEL_FLAGS)[keyof typeof PANEL_FLAGS]

/** `sessionStorage`, or null where it is blocked. Browser only. */
export function visitStorage(): FlagStorage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** The flag as last written in this visit, or the default. */
export function readVisitFlag(
  storage: FlagStorage | null,
  key: PanelFlag,
  fallback: boolean,
): boolean {
  try {
    const value = storage?.getItem(key)
    return value === '1' ? true : value === '0' ? false : fallback
  } catch {
    return fallback
  }
}

/** Remembers the flag for the rest of the visit, where the storage lets it. */
export function writeVisitFlag(
  storage: FlagStorage | null,
  key: PanelFlag,
  value: boolean,
): void {
  try {
    storage?.setItem(key, value ? '1' : '0')
  } catch {
    // Not remembered: the choice still holds until the page is left.
  }
}
