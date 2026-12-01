// Throwaway: screenshots of /catalog (layout B), the product sheet and the panel's product step.
import { chromium } from '@playwright/test'
import { deflateSync } from 'node:zlib'
import { mkdirSync } from 'node:fs'

const OUT = process.argv[2]
mkdirSync(OUT, { recursive: true })
const BASE = 'http://localhost:3000'
const USER = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

function crcTable() { return Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 }) }
const T = crcTable()
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]); const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(body)); return Buffer.concat([l, body, c]) }
function png(w, h, [r, g, b]) {
  const rows = []
  for (let y = 0; y < h; y++) { const row = Buffer.alloc(1 + w * 3); for (let x = 0; x < w; x++) { const sofa = y > h * 0.45 && y < h * 0.8 && x > w * 0.12 && x < w * 0.88; const back = y > h * 0.3 && y <= h * 0.45 && x > w * 0.15 && x < w * 0.85; const on = sofa || back; row[1 + x * 3] = on ? r : 0xf2; row[2 + x * 3] = on ? g : 0xef; row[3 + x * 3] = on ? b : 0xea } rows.push(row) }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', hd), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))])
}
const COLOURS = { grey: [0x8a, 0x8d, 0x91], blue: [0x3d, 0x5a, 0x80], green: [0x6b, 0x7f, 0x5e], sand: [0xc8, 0xb0, 0x8a], rust: [0xa8, 0x55, 0x3a] }

function card(id, name, [width, depth, height], price, extra = {}) {
  const url = `https://www.bonami.cz/p/${id}`
  return { id: `bonami-cz:${id}`, name, shop: 'bonami-cz', url, imageUrl: `https://img.example/${extra.colour ?? 'grey'}-1.png`, price, oldPrice: null, currency: 'CZK', available: true, kind: 'sofa', width, depth, height, unknownSides: [], tier: null, variantCount: 1, seats: null, seatsSource: null, mattressWidth: null, matchesStyle: false, affiliateUrl: `https://partner.example/?url=${encodeURIComponent(url)}`, ...extra }
}
const CARDS = [
  card('arlo', 'Arlo 3-seat sofa, grey bouclé', [2180, 920, 840], 1899000, { oldPrice: 2449000, seats: 3, seatsSource: 'size', variantCount: 2, colour: 'grey' }),
  card('teo', 'Teo 3-seat sofa', [2050, 880, 860], 1549000, { seats: 3, seatsSource: 'size', colour: 'blue' }),
  card('oslo', 'Oslo 2-seat sofa', [1760, 860, 780], 1199000, { seats: 3, seatsSource: 'size', colour: 'green' }),
  card('nora', 'Nora sofa in light linen', [1700, 900, 800], 999000, { seats: 2, seatsSource: 'size', colour: 'sand', available: false }),
  card('malmo', 'Malmö sofa bed with storage', [2100, 950, 900], 2299000, { kind: 'sofa_bed', seats: 3, seatsSource: 'feed', colour: 'rust' }),
  card('lund', 'Lund modular sofa', [2600, 1000, 820], 3199000, { seats: 4, seatsSource: 'size', colour: 'grey' }),
]
const arlo = CARDS[0]
const arloBlue = { ...arlo, id: 'bonami-cz:arlo-blue', name: 'Arlo 3-seat sofa, blue velvet', price: 2049000, oldPrice: null, imageUrl: 'https://img.example/blue-1.png' }
const variants = [{ ...arlo, colour: 'šedá' }, { ...arloBlue, colour: 'modrá', available: false }]
const detail = (c, colour, col) => ({ ...c, colour, images: [1, 2, 3, 4].map((n) => `https://img.example/${col}-${n}.png`), description: 'A deep three-seat sofa with a solid beech frame and removable bouclé covers.\nSeat height 44 cm, seat depth 58 cm.\nThe covers can be washed at 30 °C. Assembly takes about ten minutes: screw in the legs and attach the back cushions.\nDelivered in two boxes.\nWarranty 2 years.\nMade in Poland.\nThis line and the ones after are folded away until "Show more".', params: [['Barva', colour]], tags: { style: null, secondStyle: null, palette: 'warm', materials: ['fabric', 'wood'] }, styleMatch: { palette: 'warm', materials: ['fabric'] }, matchesStyle: true })
const PRODUCTS = { [arlo.id]: { product: detail(arlo, 'šedá', 'grey'), variants }, [arloBlue.id]: { product: detail(arloBlue, 'modrá', 'blue'), variants } }

async function stubs(page) {
  await page.route('**/api/auth/**', (r) => r.request().url().endsWith('/get-session') ? r.fulfill({ json: { user: USER, session: {} } }) : r.fulfill({ status: 404, json: {} }))
  await page.route('**/api/taste**', (r) => r.fulfill({ json: { status: 'ok', taste: null } }))
  await page.route('**/api/images/**', (r) => r.fulfill({ status: 404, json: {} }))
  await page.route('**/api/account/getting-started', (r) => r.fulfill({ json: { status: 'ok', dismissed: true, choseFromCatalogue: false } }))
  await page.route('**/api/catalogue/market', (r) => r.fulfill({ json: { status: 'ok', market: null } }))
  await page.route('**/api/catalogue', (r) => r.fulfill({ json: { status: 'ok', market: 'cz', results: CARDS, nextCursor: null } }))
  await page.route('**/api/catalogue/product**', (r) => { const id = new URL(r.request().url()).searchParams.get('id'); return PRODUCTS[id] ? r.fulfill({ json: { status: 'ok', ...PRODUCTS[id] } }) : r.fulfill({ status: 404, json: { status: 'not-found' } }) })
  await page.route('https://img.example/**', (r) => { const col = r.request().url().split('/').pop().split('-')[0]; const shade = Number(r.request().url().match(/-(\d)\.png/)[1]); const base = COLOURS[col] ?? COLOURS.grey; return r.fulfill({ contentType: 'image/png', body: png(240, 240, base.map((v) => Math.max(0, v - shade * 12))) }) })
}

const browser = await chromium.launch()
async function shot(name, width, height, run) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await stubs(page)
  await run(page)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  console.log(name, 'horizontal overflow px:', overflow)
  await context.close()
}

await shot('catalog-1280', 1280, 900, async (page) => { await page.goto(`${BASE}/catalog`); await page.getByTestId('catalog-row').first().waitFor() })
await shot('catalog-1024', 1024, 800, async (page) => { await page.goto(`${BASE}/catalog`); await page.getByTestId('catalog-row').first().waitFor() })
await shot('catalog-400', 400, 860, async (page) => { await page.goto(`${BASE}/catalog`); await page.getByTestId('catalog-row').first().waitFor() })
await shot('catalog-400-filters', 400, 860, async (page) => { await page.goto(`${BASE}/catalog`); await page.getByTestId('catalog-row').first().waitFor(); await page.getByRole('button', { name: 'Kinds and filters' }).click() })
await shot('catalog-product-sheet-1280', 1280, 900, async (page) => { await page.goto(`${BASE}/catalog`); await page.getByTestId('catalog-row').first().click(); await page.getByRole('dialog', { name: 'Product' }).getByRole('heading', { level: 2, name: /Arlo/ }).waitFor() })
await shot('catalog-product-sheet-400', 400, 860, async (page) => { await page.goto(`${BASE}/catalog?product=bonami-cz%3Aarlo`); await page.getByRole('dialog', { name: 'Product' }).getByRole('heading', { level: 2, name: /Arlo/ }).waitFor() })
await shot('panel-product-step', 1280, 900, async (page) => {
  await page.goto(`${BASE}/editor`)
  const canvas = page.getByRole('application', { name: 'Floor plan canvas' })
  await page.locator('canvas').first().waitFor()
  const box = await canvas.boundingBox()
  const x = box.x + box.width / 2 - 150, y = box.y + box.height / 2
  await page.getByRole('button', { name: 'Room', exact: true }).click()
  await page.mouse.move(x - 250, y - 150); await page.mouse.down(); await page.mouse.move(x + 250, y + 150, { steps: 5 }); await page.mouse.up()
  await page.getByRole('region', { name: 'Furniture', exact: true }).getByRole('button', { name: 'Add: Sofa', exact: true }).click()
  await page.getByRole('region', { name: 'Item' }).getByRole('button', { name: 'Find in catalogue' }).click()
  const finder = page.getByRole('dialog', { name: 'Find in catalogue' })
  await finder.getByTestId('catalogue-row').first().click()
  await finder.getByTestId('finder-product-step').getByRole('heading', { level: 2 }).waitFor()
})
await browser.close()
