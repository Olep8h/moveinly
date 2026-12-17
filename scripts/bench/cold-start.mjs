// What a fresh copy of the Worker costs: its start (the modules it loads at once) and its first
// and second request, in milliseconds of CPU, from V8's profiler in the local Workers runtime.
// The numbers are this computer's, not Cloudflare's: compare builds with them, nothing else.
// Nothing leaves the computer: outgoing requests are answered 503, there is no cookie or secret.
//   CLOUDFLARE_ENV=preview pnpm build
//   node scripts/bench/cold-start.mjs [--runs=15] [--path=/projects] [--dir=dist/server] [--top]
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    runs: { type: 'string', default: '15' },
    path: { type: 'string', default: '/projects' },
    dir: { type: 'string', default: 'dist/server' },
    top: { type: 'boolean', default: false },
  },
})

// Miniflare comes with wrangler.
const require = createRequire(import.meta.url)
const { Miniflare, convertV4MiniflareOptions } = createRequire(
  require.resolve('wrangler'),
)('miniflare')

const root = resolve(values.dir)
const config = JSON.parse(readFileSync(join(root, 'wrangler.json'), 'utf8'))
const files = readdirSync(root, { recursive: true })
  .map(String)
  .filter((file) => /\.m?js$/.test(file))

/** Loads the Worker on the first call, so its start can be timed, and then passes requests on. */
const ENTRY = `
let worker
export default {
  async fetch(request, env, ctx) {
    if (!worker) {
      worker = (await import('./index.js')).default
      return new Response('started')
    }
    return worker.fetch(request, env, ctx)
  },
}`

/** The profiler of one Worker over the inspector's socket. */
async function inspectorOf(url) {
  const list = new URL('/json', url)
  list.protocol = 'http:'
  const targets = await (await fetch(list)).json()
  const target = targets.find((one) => /user/.test(one.id)) ?? targets[0]
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((done, failed) => {
    socket.onopen = done
    socket.onerror = failed
  })
  const waiting = new Map()
  let last = 0
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data)
    waiting.get(message.id)?.(message.result)
    waiting.delete(message.id)
  }
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++last, done)
      socket.send(JSON.stringify({ id: last, method, params }))
    })
  return { send, close: () => socket.close() }
}

/** The working time of a profile in ms, and by file. */
function workOf(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]))
  const files = new Map()
  let total = 0
  profile.samples.forEach((id, index) => {
    const { functionName, url } = nodes.get(id).callFrame
    if (functionName === '(idle)' || functionName === '(program)') return
    const ms = profile.timeDeltas[index] / 1000
    total += ms
    const file = url.split('/').at(-1) || functionName
    files.set(file, (files.get(file) ?? 0) + ms)
  })
  return { total, files }
}

async function oneRun() {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      name: 'bench',
      modulesRoot: root,
      modules: [
        { type: 'ESModule', path: join(root, 'bench.js'), contents: ENTRY },
        ...files.map((file) => ({ type: 'ESModule', path: join(root, file) })),
      ],
      compatibilityDate: config.compatibility_date,
      compatibilityFlags: config.compatibility_flags,
      bindings: config.vars,
      serviceBindings: { ASSETS: () => new Response(null, { status: 404 }) },
      outboundService: () => new Response(null, { status: 503 }),
      inspectorPort: 0,
    }),
  )
  try {
    const origin = await mf.ready
    const inspector = await inspectorOf(await mf.getInspectorURL())
    await inspector.send('Profiler.enable')
    await inspector.send('Profiler.setSamplingInterval', { interval: 200 })
    const ask = async () => {
      await inspector.send('Profiler.start')
      const began = performance.now()
      const response = await fetch(new URL(values.path, origin), {
        redirect: 'manual',
      })
      await response.arrayBuffer()
      const wall = performance.now() - began
      const { profile } = await inspector.send('Profiler.stop')
      return { wall, status: response.status, ...workOf(profile) }
    }
    const start = await ask()
    const first = await ask()
    const second = await ask()
    inspector.close()
    return { start, first, second }
  } finally {
    await mf.dispose()
  }
}

const median = (numbers) =>
  numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)]
const ms = (number) => `${number.toFixed(1)} ms`

const runs = []
for (let i = 0; i < Number(values.runs); i++) runs.push(await oneRun())
console.log(
  `${values.path} (${runs[0].first.status}), ${runs.length} fresh copies, medians`,
)
for (const which of ['start', 'first', 'second'])
  console.log(
    `  ${which.padEnd(6)} ${ms(median(runs.map((run) => run[which].total)))} of work, ${ms(median(runs.map((run) => run[which].wall)))} on the clock`,
  )
if (values.top) {
  const middle = runs
    .toSorted((a, b) => a.first.total - b.first.total)
    .at(Math.floor(runs.length / 2))
  console.log('  first request by file, the middle run:')
  for (const [file, time] of [...middle.first.files]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, 15))
    console.log(`    ${ms(time).padStart(9)}  ${file}`)
}
