// A smoke run of the four model variants: each must find a room photo closer to a room than to a
// car. Run: pnpm catalogue:style-smoke
import { VARIANTS, cosine, loadVariant } from './models'

const PHOTO = 'public/quiz/scandinavian-pexels-9565782-640.webp'
const TEXTS = ['a living room with a sofa', 'a car on a road']

let failed = false
for (const variant of VARIANTS) {
  const started = performance.now()
  const model = await loadVariant(variant)
  const [image] = await model.images([PHOTO])
  const [room, car] = await model.texts(TEXTS)
  const ok = cosine(image, room) > cosine(image, car)
  failed ||= !ok
  console.log(
    `${variant.id}: dimension ${image.length}, room ${cosine(image, room).toFixed(3)}, car ${cosine(image, car).toFixed(3)}, ${ok ? 'ok' : 'WRONG'}, ${Math.round(performance.now() - started)} ms`,
  )
}
if (failed) process.exitCode = 1
