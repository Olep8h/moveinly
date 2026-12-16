import { spawn } from 'node:child_process'
import { cp, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { connect, createServer } from 'node:net'
import type { AddressInfo } from 'node:net'
import path from 'node:path'

// The built Worker in the Workers runtime itself (workerd, the binary wrangler brings), with nothing
// in front of it: `pnpm start` and `wrangler dev` put a proxy there, which hides a client that left.

const BUILD = path.resolve('dist/server')

interface BuiltConfig {
  main: string
  compatibility_date: string
  compatibility_flags: string[]
  vars: Record<string, unknown>
}

/** Which import of the build is made slow: the file it is in and the start of the chunk's name. */
export interface SlowImport {
  file: RegExp
  chunk: string
  ms: number
}

const LOADING = 'slow import begins'

/** A string in Cap'n Proto's text format; the build's names and values need no more than JSON's. */
const text = (value: unknown) =>
  JSON.stringify(typeof value === 'string' ? value : JSON.stringify(value))

async function workerdBinary(): Promise<string> {
  const wrangler = await realpath('node_modules/wrangler/package.json')
  const { default: binary } = createRequire(wrangler)('workerd') as {
    default: string
  }
  return binary
}

async function freePort(): Promise<number> {
  const server = createServer()
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  await new Promise((done) => server.close(done))
  return port
}

async function slowDown(files: string[], dir: string, slow: SlowImport) {
  let changed = 0
  for (const file of files.filter((name) => slow.file.test(name))) {
    const source = await readFile(path.join(dir, file), 'utf8')
    const slowed = source.replace(
      new RegExp(`import\\("[^"]*/${slow.chunk}-[^"]+\\.js"\\)`, 'g'),
      (found) => {
        changed += 1
        return `(console.log("${LOADING}"), scheduler.wait(${slow.ms}).then(() => ${found}))`
      },
    )
    await writeFile(path.join(dir, file), slowed)
  }
  if (changed !== 1)
    throw new Error(
      `The build has ${changed} imports of "${slow.chunk}" in ${slow.file}, not 1.`,
    )
}

/** Starts a copy of the build (in `dir`) with one import made slow; a fresh isolate every time. */
export async function startBuiltWorker(dir: string, slow: SlowImport) {
  await cp(BUILD, dir, { recursive: true })
  const config = JSON.parse(
    await readFile(path.join(dir, 'wrangler.json'), 'utf8'),
  ) as BuiltConfig
  const files = (await readdir(dir, { recursive: true }))
    .filter((name) => name.endsWith('.js'))
    .map((name) => name.split(path.sep).join('/'))
  await slowDown(files, dir, slow)

  const port = await freePort()
  // The entry is the first module; the date and the flags are the site's own.
  const modules = [
    config.main,
    ...files.filter((name) => name !== config.main),
  ].map((name) => `(name = ${text(name)}, esModule = embed ${text(name)})`)
  const bindings = Object.entries(config.vars).map(
    ([name, value]) => `(name = ${text(name)}, text = ${text(value)})`,
  )
  await writeFile(
    path.join(dir, 'worker.capnp'),
    `using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (
  services = [(name = "app", worker = (
    modules = [${modules.join(', ')}],
    compatibilityDate = ${text(config.compatibility_date)},
    compatibilityFlags = [${config.compatibility_flags.map(text).join(', ')}],
    bindings = [${bindings.join(', ')}]
  ))],
  sockets = [(name = "http", address = "127.0.0.1:${port}", http = (), service = "app")]
);
`,
  )

  const runtime = spawn(
    await workerdBinary(),
    ['serve', path.join(dir, 'worker.capnp')],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let output = ''
  const note = (chunk: Buffer) => (output += chunk.toString())
  runtime.stdout.on('data', note)
  runtime.stderr.on('data', note)

  const waitFor = async (what: string, isSo: () => Promise<boolean>) => {
    const end = Date.now() + 20_000
    while (!(await isSo())) {
      if (Date.now() > end || runtime.exitCode !== null)
        throw new Error(`workerd: ${what} did not happen.\n${output}`)
      await new Promise((done) => setTimeout(done, 20))
    }
  }
  await waitFor(
    'listening',
    () =>
      new Promise((done) => {
        const socket = connect(port, '127.0.0.1')
        socket.on('connect', () => (socket.destroy(), done(true)))
        socket.on('error', () => done(false))
      }),
  )

  const headers = { accept: 'text/html', 'sec-fetch-dest': 'document' }
  return {
    /** Asks for a page and leaves (the connection is reset) while the slow import is on its way. */
    async leaveWhileLoading(pathname: string) {
      const socket = connect(port, '127.0.0.1')
      socket.on('error', () => undefined)
      socket.write(
        `GET ${pathname} HTTP/1.1\r\nHost: localhost\r\n` +
          Object.entries(headers)
            .map(([name, value]) => `${name}: ${value}\r\n`)
            .join('') +
          '\r\n',
      )
      await waitFor('the slow import', () =>
        Promise.resolve(output.includes(LOADING)),
      )
      socket.resetAndDestroy()
      // The runtime ends the request once it notices; well within the slow import.
      await new Promise((done) => setTimeout(done, 200))
    },
    async statusOf(pathname: string): Promise<number> {
      const response = await fetch(`http://127.0.0.1:${port}${pathname}`, {
        headers,
        signal: AbortSignal.timeout(10_000),
      })
      await response.text()
      return response.status
    },
    async stop() {
      const ended = new Promise((done) => runtime.once('exit', done))
      if (runtime.exitCode === null && runtime.kill()) await ended
    },
  }
}
