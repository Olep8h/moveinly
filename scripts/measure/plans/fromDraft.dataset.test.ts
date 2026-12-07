// The product's conversion on every stored answer of the S0 measurement (outside the repository:
// `PLAN_DATASET=<folder> pnpm exec vitest run scripts/measure/plans/fromDraft.dataset.test.ts`;
// skipped without it, so in CI). Every answer must give a valid plan, and the plan's cover of the
// truth must not fall by more than a point against the drawn contours.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isSimplePolygon, parsePlan } from '#/domain'
import { overlapShare } from '#/domain/draft/overlap'
import { convert } from './convert'
import { readDraft } from './draft'
import { paths } from './dataset'
import { coverIoU, toPixels } from './scoring'
import type { Frame } from './scoring'
import { truthSchema } from './truth'

const dataset = process.env.PLAN_DATASET
const CELL = 4

interface Case {
  name: string
  plan: string
  frame: Frame
  draft: unknown
}

function cases(folder: string): Case[] {
  const runs = join(folder, 'runs')
  const stored = readdirSync(runs).flatMap((stage) =>
    readdirSync(join(runs, stage))
      .filter((file) => file.endsWith('.json'))
      .map((file) => ({
        name: `${stage}/${file}`,
        path: join(runs, stage, file),
      })),
  )
  const extra = readdirSync(join(folder, 's3-cases'))
    .filter((file) => file.endsWith('.json'))
    .map((file) => ({
      name: `s3-cases/${file}`,
      path: join(folder, 's3-cases', file),
    }))
  return [...stored, ...extra].map(({ name, path }) => {
    const answer = JSON.parse(readFileSync(path, 'utf8')) as {
      plan: string
      frame: Frame
      draft: unknown
    }
    return { name, plan: answer.plan, frame: answer.frame, draft: answer.draft }
  })
}

describe.skipIf(!dataset)('fromDraft on the S0 answers', () => {
  it('makes a valid plan of every answer and keeps the cover', () => {
    const folder = dataset ?? ''
    const at = paths(folder)
    const drops: number[] = []
    const report: string[] = []
    for (const one of cases(folder)) {
      const draft = readDraft(one.draft)
      if (!draft || !existsSync(at.truth(one.plan))) continue
      const truth = truthSchema.parse(
        JSON.parse(readFileSync(at.truth(one.plan), 'utf8')),
      )
      if (truth.kind === 'not-a-plan' || draft.rooms.length === 0) continue
      const picture = readFileSync(at.picture(one.plan))
      const [W, H] = [picture.readUInt32BE(16), picture.readUInt32BE(20)]
      const product = convert(draft, one.frame, W, H)
      expect(product, one.name).not.toBeNull()
      if (!product) continue
      expect(() => parsePlan(product.plan), one.name).not.toThrow()
      const rooms = product.plan.rooms
      for (const room of rooms)
        expect(isSimplePolygon(room.points), one.name).toBe(true)
      for (let i = 0; i < rooms.length; i++)
        for (let j = i + 1; j < rooms.length; j++)
          expect(
            overlapShare(rooms[i].points, rooms[j].points),
            one.name,
          ).toBeLessThanOrEqual(0.05)
      const truthRooms = truth.rooms.map((r) => r.contour)
      const drawn = draft.rooms.map((r) =>
        r.contour.map((p) => toPixels(p, one.frame, W, H)),
      )
      const before = coverIoU(truthRooms, drawn, W, H, CELL)
      const after = coverIoU(truthRooms, product.rooms, W, H, CELL)
      drops.push(before - after)
      report.push(
        `${one.name}: cover ${(before * 100).toFixed(1)} → ${(after * 100).toFixed(1)}, rooms left out ${product.leftOut}, partitions ${product.plan.wallThickness} mm, exterior ${Math.max(0, ...rooms.flatMap((r) => r.points.map((p) => p.wallThickness ?? 0)))} mm, openings ${product.plan.openings.length}/${draft.openings.length}`,
      )
    }
    const mean = drops.reduce((s, d) => s + d, 0) / drops.length
    console.log(
      `${drops.length} answers; cover drop mean ${(mean * 100).toFixed(2)} points, worst ${(Math.max(...drops) * 100).toFixed(2)}\n${report.join('\n')}`,
    )
    expect(drops.length).toBeGreaterThan(0)
    expect(mean).toBeLessThanOrEqual(0.01)
  }, 300_000)
})
