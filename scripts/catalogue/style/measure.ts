// The style measurement run (B6, step 2): for each model variant, the raw cosine of every sampled
// product's picture with each style's prompts, and with the quiz photos of each style; the photo
// type of each picture. Labels are not needed here (the report reads them). Writes
// data/b6/results.json. Run: pnpm catalogue:style-measure
import { readFile, writeFile } from 'node:fs/promises'
import { RawImage } from '@huggingface/transformers'
import { QUIZ_PHOTOS, STYLE_IDS } from '#/domain'
import { photoKindOf } from '#/server/catalogue/style/photoKind'
import { promptsFor } from '#/server/catalogue/style/stylePrompts'
import { fetchImages } from './images'
import { VARIANTS, cosine, loadVariant } from './models'
import type { Candidate } from '#/server/catalogue/style/sample'

const BATCH = 16
const round = (value: number) => Math.round(value * 1e5) / 1e5
const log = (line: string) => {
  console.log(`${new Date().toISOString().slice(11, 19)} ${line}`)
}

const read = async (path: string) =>
  JSON.parse(await readFile(path, 'utf8')) as Candidate[]
const products = [
  ...(await read('data/b6/sample.json')),
  ...(await read('data/b6/stats-sample.json')),
]

log(`${products.length} products: fetching pictures`)
const { paths, failed } = await fetchImages(
  products.map((product) => product.imageUrl),
  log,
)
const usable = products.filter((product) => paths.has(product.imageUrl))
log(`${usable.length} pictures, ${failed.length} failed`)

// Photo type, and the pictures that cannot be decoded.
const photoKind: Record<string, 'packshot' | 'interior'> = {}
const undecodable: string[] = []
for (const product of usable) {
  try {
    const picture = await (
      await RawImage.read(paths.get(product.imageUrl) ?? '')
    ).resize(200, 200)
    photoKind[product.id] = photoKindOf(
      picture.data,
      picture.width,
      picture.height,
      picture.channels,
    )
  } catch {
    undecodable.push(product.id)
  }
}
const measured = usable.filter((product) => !undecodable.includes(product.id))
log(`${measured.length} pictures decoded, ${undecodable.length} not`)

const quizStyles = QUIZ_PHOTOS.map((photo) => photo.style)
const quizPaths = QUIZ_PHOTOS.map((photo) => `public/quiz/${photo.id}-640.webp`)

const variants: Record<
  string,
  {
    model: string
    revision: string
    dtype: string
    msPerPicture: number
    products: Record<string, { raw: number[]; quiz: number[] }>
  }
> = {}

for (const variant of VARIANTS) {
  log(`${variant.id}: loading`)
  const model = await loadVariant(variant)
  // One averaged, unit-length text vector per style and kind.
  const textOf = new Map<string, Float32Array>()
  for (const kind of new Set(measured.map((product) => product.kind)))
    for (const style of STYLE_IDS) {
      const vectors = await model.texts(promptsFor(style, kind))
      const sum = vectors[0].map((_, index) =>
        vectors.reduce((total, vector) => total + vector[index], 0),
      )
      const length = Math.hypot(...sum) || 1
      textOf.set(
        `${kind}|${style}`,
        sum.map((value) => value / length),
      )
    }
  const quiz = await model.images(quizPaths)
  const results: Record<string, { raw: number[]; quiz: number[] }> = {}
  const started = performance.now()
  for (let at = 0; at < measured.length; at += BATCH) {
    const batch = measured.slice(at, at + BATCH)
    const vectors = await model.images(
      batch.map((product) => paths.get(product.imageUrl) ?? ''),
    )
    batch.forEach((product, index) => {
      const image = vectors[index]
      results[product.id] = {
        raw: STYLE_IDS.map((style) =>
          round(cosine(image, textOf.get(`${product.kind}|${style}`) ?? image)),
        ),
        // The mean of the three closest quiz photos of each style.
        quiz: STYLE_IDS.map((style) => {
          const closest = quiz
            .filter((_, photo) => quizStyles[photo] === style)
            .map((vector) => cosine(image, vector))
            .sort((a, b) => b - a)
            .slice(0, 3)
          return round(
            closest.reduce((total, value) => total + value, 0) /
              (closest.length || 1),
          )
        }),
      }
    })
    if ((at / BATCH) % 25 === 0)
      log(`${variant.id}: ${at + batch.length} / ${measured.length}`)
  }
  variants[variant.id] = {
    model: variant.model,
    revision: variant.revision,
    dtype: variant.dtype,
    msPerPicture: Math.round((performance.now() - started) / measured.length),
    products: results,
  }
}

await writeFile(
  'data/b6/results.json',
  `${JSON.stringify({ photoKind, failed, undecodable, variants })}\n`,
)
log('written data/b6/results.json')
