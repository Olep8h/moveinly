// The owner's labelling page for the style measurement: one product at a time, only its picture
// and kind (what the model sees); the name and shop open with `n`. Answers go to
// data/b6/labels.json after each product. Local only: http://127.0.0.1:4317
// Run: pnpm catalogue:label
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { PALETTE_IDS, STYLE_IDS } from '#/domain'
import {
  firstUnlabelled,
  labelSchema,
  withAnswer,
} from '#/server/catalogue/style/labels'
import type { IncomingMessage } from 'node:http'
import type { Label } from '#/server/catalogue/style/labels'
import type { Candidate } from '#/server/catalogue/style/sample'

const PORT = 4317
const SAMPLE = 'data/b6/sample.json'
const LABELS = 'data/b6/labels.json'

const sample = JSON.parse(await readFile(SAMPLE, 'utf8')) as Candidate[]
const en = JSON.parse(await readFile('messages/en.json', 'utf8')) as Record<
  string,
  string
>
const cs = JSON.parse(await readFile('messages/cs.json', 'utf8')) as Record<
  string,
  string
>
let labels: Label[] = await readFile(LABELS, 'utf8')
  .then((text) => JSON.parse(text) as Label[])
  .catch(() => [])

const ids = new Set(sample.map((item) => item.id))
const kindName = (kind: string, messages: Record<string, string>) =>
  messages[`editor_item_${kind}`] ?? kind

const state = () => ({
  items: sample.map((item) => ({
    id: item.id,
    kind: `${kindName(item.kind, en)} · ${kindName(item.kind, cs)}`,
    imageUrl: item.imageUrl,
    name: item.name,
    shop: item.shop,
  })),
  labels,
  start: firstUnlabelled(sample, labels),
  styles: STYLE_IDS.map((id) => ({
    id,
    name: `${en[`style_name_${id.replace('-', '_')}`]} · ${cs[`style_name_${id.replace('-', '_')}`]}`,
  })),
  palettes: PALETTE_IDS.map((id) => ({
    id,
    name: `${en[`style_palette_${id}`]} · ${cs[`style_palette_${id}`]}`,
  })),
})

const PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>B6 labels</title>
<style>
  body { font: 15px/1.4 Inter, system-ui, sans-serif; margin: 0; display: grid; grid-template-columns: 1fr 360px; height: 100vh; color: #37352f; }
  main { display: grid; place-items: center; background: #f7f6f3; }
  main img { max-width: 92%; max-height: 92vh; object-fit: contain; }
  aside { padding: 20px; border-left: 1px solid #e9e9e7; overflow: auto; }
  .row { display: flex; gap: 8px; align-items: center; padding: 4px 8px; border-radius: 6px; }
  .on { background: #2383e2; color: white; }
  kbd { font: 12px ui-monospace, monospace; border: 1px solid #ccc; border-radius: 4px; padding: 0 5px; }
  .muted { color: #787774; } .hidden { visibility: hidden; } h2 { font-size: 14px; margin: 16px 0 4px; }
</style></head>
<body><main><img id="picture" alt=""></main>
<aside>
  <div id="progress" class="muted"></div>
  <div id="kind" style="font-size:18px;margin:6px 0"></div>
  <div id="name" class="muted hidden"></div>
  <h2>Style (1-2) · <kbd>0</kbd> cannot tell</h2><div id="styles"></div>
  <h2>Palette</h2><div id="palettes"></div>
  <p class="muted"><kbd>Enter</kbd> save and next · <kbd>Backspace</kbd> back · <kbd>n</kbd> name and shop</p>
  <div id="note" class="muted"></div>
</aside>
<script>
let s, at, styles = [], cannot = false, palette = null
const PALETTE_KEYS = ['q', 'w', 'e', 'r', 't']
const $ = (id) => document.getElementById(id)
async function load() { s = await (await fetch('/state')).json(); at = s.start; show() }
function show() {
  if (at >= s.items.length) { $('progress').textContent = 'All ' + s.items.length + ' done. Thank you!'; return }
  const item = s.items[at], old = s.labels.find((l) => l.id === item.id)
  styles = old ? [...old.styles] : []; cannot = old ? old.cannotTell : false; palette = old ? old.palette : null
  $('picture').src = item.imageUrl
  $('progress').textContent = (at + 1) + ' / ' + s.items.length + ' · answered ' + s.labels.length
  $('kind').textContent = item.kind
  $('name').textContent = item.name + ' — ' + item.shop; $('name').classList.add('hidden')
  $('note').textContent = ''
  paint()
}
function paint() {
  $('styles').innerHTML = s.styles.map((st, i) => '<div class="row ' + (styles.includes(st.id) ? 'on' : '') + '"><kbd>' + (i + 1) + '</kbd>' + st.name + '</div>').join('')
    + '<div class="row ' + (cannot ? 'on' : '') + '"><kbd>0</kbd>Cannot tell · Nevím</div>'
  $('palettes').innerHTML = s.palettes.map((p, i) => '<div class="row ' + (palette === p.id ? 'on' : '') + '"><kbd>' + PALETTE_KEYS[i] + '</kbd>' + p.name + '</div>').join('')
}
async function save() {
  const item = s.items[at]
  const answer = { id: item.id, styles: cannot ? [] : styles, cannotTell: cannot, palette }
  const res = await fetch('/answer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(answer) })
  if (!res.ok) { $('note').textContent = 'Pick one or two styles, or 0.'; return }
  s.labels = (await res.json()).labels; at++; show()
}
document.addEventListener('keydown', (e) => {
  if (!s || at >= s.items.length) return
  if (e.key >= '1' && e.key <= '8') {
    const id = s.styles[Number(e.key) - 1].id; cannot = false
    if (styles.includes(id)) styles = styles.filter((x) => x !== id)
    else if (styles.length < 2) styles = [...styles, id]
    paint()
  } else if (e.key === '0') { cannot = !cannot; if (cannot) styles = []; paint() }
  else if (PALETTE_KEYS.includes(e.key)) { const id = s.palettes[PALETTE_KEYS.indexOf(e.key)].id; palette = palette === id ? null : id; paint() }
  else if (e.key === 'Enter') save()
  else if (e.key === 'Backspace' && at > 0) { at--; show() }
  else if (e.key === 'n') $('name').classList.toggle('hidden')
})
load()
</script></body></html>`

async function body(request: IncomingMessage) {
  let text = ''
  for await (const chunk of request) {
    text += String(chunk)
    if (text.length > 10_000) throw new Error('too large')
  }
  return text
}

createServer((request, response) => {
  const send = (status: number, type: string, content: string) => {
    response.writeHead(status, { 'content-type': type })
    response.end(content)
  }
  void (async () => {
    if (request.method === 'GET' && request.url === '/')
      return send(200, 'text/html; charset=utf-8', PAGE)
    if (request.method === 'GET' && request.url === '/state')
      return send(200, 'application/json', JSON.stringify(state()))
    if (request.method === 'POST' && request.url === '/answer') {
      const parsed = labelSchema.safeParse(JSON.parse(await body(request)))
      if (!parsed.success || !ids.has(parsed.data.id))
        return send(400, 'application/json', '{"error":"not an answer"}')
      labels = withAnswer(labels, parsed.data)
      await writeFile(LABELS, `${JSON.stringify(labels, null, 1)}\n`)
      return send(200, 'application/json', JSON.stringify({ labels }))
    }
    send(404, 'text/plain', 'not found')
  })().catch((error: unknown) => {
    send(500, 'text/plain', String(error))
  })
}).listen(PORT, '127.0.0.1', () => {
  console.log(
    `Labelling: http://127.0.0.1:${PORT}  (${labels.length} / ${sample.length} answered)`,
  )
})
