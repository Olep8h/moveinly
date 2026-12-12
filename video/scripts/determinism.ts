// Renders one composition twice and compares the two MP4s: the file's hash and every frame's
// MD5 (ffmpeg's framemd5, through Remotion's own ffmpeg). Prints the result for the README.
//
//   pnpm determinism            A2-cs
//   pnpm determinism A1-en
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const id = process.argv[2] ?? 'A2-cs'
const runs = ['run-1', 'run-2'].map((run) =>
  path.resolve('out/determinism', run),
)

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex')

const frameHashes = (file: string) =>
  execFileSync(
    'pnpm',
    [
      'exec',
      'remotion',
      'ffmpeg',
      '-v',
      'error',
      '-i',
      file,
      '-f',
      'framemd5',
      '-',
    ],
    {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    },
  )
    .split('\n')
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split(',').at(-1)?.trim() ?? '')

for (const out of runs)
  execFileSync(
    'pnpm',
    [
      'exec',
      'tsx',
      'scripts/render.ts',
      `--only=${id}`,
      '--no-stills',
      `--out=${out}`,
    ],
    {
      stdio: 'inherit',
    },
  )

const [first, second] = runs.map((out) => path.join(out, `${id}.mp4`))
const [hashA, hashB] = [sha256(first), sha256(second)]
const [framesA, framesB] = [frameHashes(first), frameHashes(second)]
const differing = framesA.filter(
  (hash, index) => hash !== framesB[index],
).length

console.log(
  `\n${id}: MP4 sha256 ${hashA === hashB ? 'identical' : 'different'}`,
)
console.log(`  run 1 ${hashA}\n  run 2 ${hashB}`)
console.log(
  `  frames: ${framesA.length} and ${framesB.length}, differing: ${differing}`,
)
process.exit(
  hashA === hashB || (differing === 0 && framesA.length === framesB.length)
    ? 0
    : 1,
)
