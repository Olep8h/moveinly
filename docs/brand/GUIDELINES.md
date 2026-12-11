# moveinly logo: usage guide

## The idea

A dimension line measures "in": moving in, in real centimetres. The line under "in" is the one ownable detail; everything else is calm, technical type.

## Files

| File | Use |
|---|---|
| `wordmark/moveinly-wordmark-mono-0075de.svg` | Main logo: app header, documents, website, partner profiles |
| `wordmark/moveinly-wordmark-black.svg` / `-white.svg` | One colour; white on blue or dark backgrounds |
| `wordmark/moveinly-wordmark-small-*.svg` | Small cut without the dimension line: use when the wordmark is under 120 px wide |
| `symbol/moveinly-symbol-mono-0075de.svg` | The "m" with its dimension line: avatars, social profiles, stickers |
| `symbol/moveinly-symbol-app-icon.svg` | White mark on a blue rounded tile |
| `symbol/favicon.svg`, `favicon.ico`, `favicon-*.png`, `apple-touch-icon.png`, `icon-192/512.png`, `maskable-512.png`, `site.webmanifest`, `head-snippet.html` | Web and PWA icons (drawn from the heavier small cut) |
| `slides/*.png`, `board.html` | Presentation board with mockups |

## Colour

| Name | HEX | RGB | Use |
|---|---|---|---|
| moveinly blue | `#0075de` | 0, 117, 222 | The logo (wordmark, symbol, icons) |
| Interface blue | `#0066c0` | 0, 102, 192 | The app's primary actions, links, blue text, selection and focus ring (`--primary` in `docs/DESIGN.md`) |
| Ink | `#000000` at 95 % (`rgba(0,0,0,0.95)`) | | One-colour logo on light backgrounds |
| White | `#ffffff` | 255, 255, 255 | Logo on blue or dark backgrounds |

The logo keeps `#0075de`: a logo is a picture, not text, and needs no 4.5:1. The interface uses `#0066c0`, a shade darker, because blue text in `#0075de` read only 4.04:1 on the sky tint `#e6f3fe` and 4.19:1 on the page ground; `#0066c0` reads 4.5:1 or more on every ground it is used on (white, the page ground, the sky tint, a muted fill). Do not use `#0075de` for text or buttons in the app, and do not recolour the logo in `#0066c0`. (Owner, 2026-12-02.)

Never put the blue logo on a blue or busy photo background: use the white version.

## Type

Letters are outlined from Space Grotesk SemiBold (SIL Open Font License, logo use allowed). The logo is paths, not live text; do not retype it in a font.

## Clear space and minimum size

- Clear space on every side: the height of the "m" (x-height). Nothing else inside it.
- Wordmark with the line: at least 120 px wide on screen. Below that, use the small cut.
- Symbol: at least 16 px (favicon); the favicon files already use a heavier line.

## Do not

- Do not move, stretch, recolour or remove only part of the dimension line.
- Do not add effects (shadows, gradients, outlines) or set the wordmark in capitals.
- Do not change the letter spacing or put the line under other letters.
- Do not place the blue logo on low-contrast backgrounds.

## Open items

- Trademark search before launch (not done).
- Mockups on the board use placeholder contacts (`moveinly.com`, a sample name). The site's address is moveinly.app (since 2026-12-10), the contact hello@moveinly.app.
