// The link preview picture of the public pages (og:image, 1200 x 630), one per language: the
// wordmark, the home page's title, what moveinly does, and a piece of a plan with a sofa that fits.
// Plain HTML, so `render.ts` can photograph it with Playwright (no new dependency); the PNGs are
// committed in `public/og/`. Run `pnpm og:images` after a change here or to the texts.
import { readFileSync } from 'node:fs'

export type OgLocale = 'en' | 'cs'

const read = (path: string) =>
  readFileSync(new URL(`../../${path}`, import.meta.url))

const messages = (locale: OgLocale) =>
  JSON.parse(read(`messages/${locale}.json`).toString('utf8')) as Record<
    string,
    string
  >

/** The texts on the card: the home page's own title, a line of what it does, the "Fits" mark. */
export function ogTexts(locale: OgLocale) {
  const m = messages(locale)
  return {
    title: m.home_title,
    line: m.og_card_line,
    fits: m.home_play_fits,
  }
}

const fontFace = (file: string) =>
  `url(data:font/woff2;base64,${read(`node_modules/@fontsource-variable/inter/files/${file}`).toString('base64')}) format('woff2')`

/** A piece of a plan, cut by the card's right and bottom edges: two rooms, a door, a sofa that fits. */
function planSvg(fits: string, width: string): string {
  const wall = '#37352f'
  return `
<svg viewBox="0 0 560 630" width="560" height="630" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="0" y="0" width="560" height="630" fill="#f6f5f4"/>
  <g fill="none" stroke="${wall}" stroke-width="14" stroke-linecap="square">
    <path d="M60 110 H600"/>
    <path d="M60 110 V700"/>
    <path d="M60 400 H210"/>
    <path d="M300 400 H600"/>
  </g>
  <g fill="#ffffff">
    <rect x="67" y="117" width="540" height="276"/>
    <rect x="67" y="407" width="540" height="300"/>
    <rect x="210" y="393" width="90" height="14"/>
  </g>
  <g fill="none" stroke="#9b9a97" stroke-width="3">
    <rect x="360" y="470" width="150" height="90" rx="8"/>
    <circle cx="385" cy="450" r="14"/>
    <circle cx="485" cy="450" r="14"/>
  </g>
  <path d="M210 400 A90 90 0 0 1 300 490" fill="none" stroke="#9b9a97" stroke-width="2" stroke-dasharray="6 6"/>
  <path d="M210 400 L210 490" stroke="#9b9a97" stroke-width="2"/>
  <g>
    <rect x="150" y="150" width="300" height="110" rx="14" fill="#e6f3fe" stroke="#0075de" stroke-width="4"/>
    <rect x="168" y="168" width="264" height="44" rx="8" fill="#ffffff" stroke="#0075de" stroke-width="2"/>
  </g>
  <g stroke="#0075de" stroke-width="2">
    <path d="M150 292 H450"/>
    <path d="M150 282 V302"/>
    <path d="M450 282 V302"/>
  </g>
  <rect x="252" y="306" width="96" height="34" rx="6" fill="#ffffff"/>
  <text x="300" y="331" text-anchor="middle" font-size="22" font-weight="600" fill="#0075de">${width}</text>
  <g transform="translate(372 126)">
    <rect x="0" y="0" width="${fits.length * 15 + 56}" height="48" rx="24" fill="#1aae39"/>
    <path d="M18 25 l8 8 l14 -16" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="50" y="32" font-size="24" font-weight="600" fill="#ffffff">${fits}</text>
  </g>
</svg>`
}

/** The whole card as an HTML page of 1200 x 630. */
export function ogCardHtml(locale: OgLocale): string {
  const texts = ogTexts(locale)
  const wordmark = read(
    'docs/brand/wordmark/moveinly-wordmark-mono-0075de.svg',
  ).toString('utf8')
  return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8">
<style>
  @font-face { font-family: Inter; font-weight: 100 900; src: ${fontFace('inter-latin-wght-normal.woff2')}; unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215; }
  @font-face { font-family: Inter; font-weight: 100 900; src: ${fontFace('inter-latin-ext-wght-normal.woff2')}; unicode-range: U+0100-02AF, U+0304, U+0308, U+0329, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF; }
  * { margin: 0; box-sizing: border-box; }
  html, body { width: 1200px; height: 630px; overflow: hidden; }
  body { font-family: Inter, sans-serif; background: #ffffff; color: rgba(0,0,0,0.95); display: flex; }
  .text { width: 640px; padding: 64px 0 56px 72px; display: flex; flex-direction: column; }
  .logo svg { width: 260px; height: auto; display: block; }
  h1 { margin-top: 64px; font-size: 54px; line-height: 1.12; font-weight: 700; letter-spacing: -0.02em; }
  p { margin-top: 24px; font-size: 26px; line-height: 1.4; color: #615d59; }
  .site { margin-top: auto; font-size: 24px; font-weight: 600; color: #0066c0; }
  .plan { width: 560px; height: 630px; }
  svg text { font-family: Inter, sans-serif; }
</style></head>
<body>
  <div class="text">
    <div class="logo">${wordmark}</div>
    <h1>${texts.title}</h1>
    <p>${texts.line}</p>
    <div class="site">moveinly.app</div>
  </div>
  <div class="plan">${planSvg(texts.fits, '200 cm')}</div>
</body></html>`
}
