// Product pictures for the style measurement, fetched with care for the shops' servers: at most
// two at a time per host and half a second between requests to one host. Kept in
// .cache/b6/images/ by a hash of the address, so a picture is fetched once.
import { createHash } from 'node:crypto'
import { access, mkdir, writeFile } from 'node:fs/promises'

const DIR = '.cache/b6/images'
const PER_HOST = 2
const PAUSE_MS = 500
const AGENT = 'moveinly-catalogue (style measurement)'

const pathOf = (url: string) =>
  `${DIR}/${createHash('sha1').update(url).digest('hex')}`

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  )
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** The local file of each picture; the addresses that could not be fetched. */
export async function fetchImages(
  urls: string[],
  log: (line: string) => void = () => {},
): Promise<{ paths: Map<string, string>; failed: string[] }> {
  await mkdir(DIR, { recursive: true })
  const paths = new Map<string, string>()
  const failed: string[] = []
  const byHost = new Map<string, string[]>()
  for (const url of new Set(urls)) {
    const host = new URL(url).host
    byHost.set(host, [...(byHost.get(host) ?? []), url])
  }
  let done = 0
  const total = new Set(urls).size
  const fetchOne = async (url: string) => {
    const path = pathOf(url)
    if (await exists(path)) {
      paths.set(url, path)
      return false
    }
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': AGENT },
        signal: AbortSignal.timeout(30_000),
      })
      if (!response.ok) throw new Error(String(response.status))
      await writeFile(path, Buffer.from(await response.arrayBuffer()))
      paths.set(url, path)
    } catch {
      failed.push(url)
    }
    return true
  }
  await Promise.all(
    [...byHost.values()].map(async (queue) => {
      const lanes = Array.from({ length: PER_HOST }, async (_, lane) => {
        for (let index = lane; index < queue.length; index += PER_HOST) {
          const fetched = await fetchOne(queue[index])
          done++
          if (done % 200 === 0) log(`pictures ${done} / ${total}`)
          if (fetched) await sleep(PAUSE_MS)
        }
      })
      await Promise.all(lanes)
    }),
  )
  return { paths, failed }
}
