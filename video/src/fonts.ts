// Inter, the app's typeface, from the same `@fontsource-variable/inter` files the app serves
// (self-hosted, nothing from the network). `loadFont` holds every render until both faces are in.
import { loadFont } from '@remotion/fonts'
import latinExt from '@fontsource-variable/inter/files/inter-latin-ext-wght-normal.woff2'
import latin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'

export const FONT_FAMILY = 'Inter'

/** The unicode ranges of the two faces, as `@fontsource-variable/inter/wght.css` gives them. */
const LATIN =
  'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT =
  'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'

export const fontsLoaded = Promise.all([
  loadFont({
    family: FONT_FAMILY,
    url: latin,
    weight: '100 900',
    unicodeRange: LATIN,
    format: 'woff2',
  }),
  loadFont({
    family: FONT_FAMILY,
    url: latinExt,
    weight: '100 900',
    unicodeRange: LATIN_EXT,
    format: 'woff2',
  }),
])
