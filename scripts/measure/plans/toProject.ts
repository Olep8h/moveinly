// S0: turns each traced truth into a moveinly project file (the plan picture as its image, the rooms
// in millimetres), so the truth can be opened in the editor and checked there.
//   pnpm tsx scripts/measure/plans/toProject.ts <dataset>   writes <dataset>/editor/<id>.moveinly.json
// A sheet without a scale is drawn at 10 mm per pixel.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createEmptyPlan, createId, createPolygonRoom } from '#/domain'
import { serializeProject } from '#/features/projects/projectFile'
import { datasetArg, paths, readManifest } from './dataset'
import { truthSchema } from './truth'

const UNSCALED_MM_PER_PIXEL = 10
const dataset = datasetArg()
const at = paths(dataset)
mkdirSync(join(dataset, 'editor'), { recursive: true })

for (const entry of readManifest(dataset)) {
  if (!existsSync(at.truth(entry.id))) continue
  const truth = truthSchema.parse(
    JSON.parse(readFileSync(at.truth(entry.id), 'utf8')),
  )
  if (truth.rooms.length === 0) continue
  const scale = truth.mmPerPixel ?? UNSCALED_MM_PER_PIXEL
  const plan = createEmptyPlan()
  plan.rooms = truth.rooms.map((room) =>
    createPolygonRoom({
      name: room.name,
      kind: room.kind,
      points: room.contour.map((p) => ({ x: p.x * scale, y: p.y * scale })),
    }),
  )
  plan.underlay = {
    imageId: createId(),
    x: 0,
    y: 0,
    mmPerPixel: scale,
    opacity: 0.6,
    locked: true,
  }
  const image = {
    name: `${entry.id}.png`,
    type: 'image/png',
    data: readFileSync(at.picture(entry.id)).toString('base64'),
  }
  writeFileSync(
    join(dataset, 'editor', `${entry.id}.moveinly.json`),
    serializeProject({ name: `Truth ${entry.id}`, plan }, Date.now(), image),
  )
  console.log(`${entry.id}: ${plan.rooms.length} rooms at ${scale} mm/px`)
}
