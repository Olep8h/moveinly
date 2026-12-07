// A made-up request for a draft: a 1000 × 800 sheet and its quarters shown twice as large.
import { base64Of, jpegHead, pngHead, webpHead } from './images'
import type { TileRole } from '../limits'

export const SHEET = { width: 1000, height: 800 }
const QUARTER = { width: 550, height: 440 }

const quarter = (role: TileRole, x: number, y: number) => ({
  role,
  mediaType: 'image/webp',
  data: base64Of(webpHead(QUARTER.width * 2, QUARTER.height * 2), 3000),
  x,
  y,
  ...QUARTER,
})

/** The body the browser sends (S4), as plain JSON. */
export const requestBody = () => ({
  width: SHEET.width,
  height: SHEET.height,
  tiles: [
    {
      role: 'whole',
      mediaType: 'image/png',
      data: base64Of(pngHead(SHEET.width, SHEET.height), 3000),
      x: 0,
      y: 0,
      ...SHEET,
    },
    quarter('top-left', 0, 0),
    quarter('top-right', SHEET.width - QUARTER.width, 0),
    quarter('bottom-left', 0, SHEET.height - QUARTER.height),
    quarter(
      'bottom-right',
      SHEET.width - QUARTER.width,
      SHEET.height - QUARTER.height,
    ),
  ],
})

export { base64Of, jpegHead }
