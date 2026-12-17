// What a press or a key in the home page's demo landed on, told by attributes in the markup.

/** Spread on the Pause / Play button: using it is not taking over, and ends no step's demo. */
export const TOGGLE_MARK = { 'data-home-toggle': '' }
/** Spread on what is dragged in a picture: a finger on it takes over at once. */
export const HANDLE_MARK = { 'data-home-handle': '' }

const isWithin = (target: EventTarget | null, selector: string) =>
  target instanceof Element && target.closest(selector) !== null

export const isOnToggle = (target: EventTarget | null) =>
  isWithin(target, '[data-home-toggle]')
export const isOnHandle = (target: EventTarget | null) =>
  isWithin(target, '[data-home-handle]')
