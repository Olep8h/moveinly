// Pictures of the walk in 3D on given plans (not part of the e2e suite): the start, every room
// reached by "Go to", and a narrow passage when the plan has one. Against the build on E2E_PORT:
//   CLOUDFLARE_ENV=preview pnpm build
//   WALK_PLANS=a.json,b.json WALK_SHOTS_OUT=/some/dir E2E_PORT=3112 CI=1 \
//     pnpm exec playwright test -c scripts/screenshots/playwright.config.ts walk.shots.ts
// A plan file is `{ id, name, plan }` (a project as the account holds it). Motion is reduced, so a
// key is one step of 25 cm or 10° and every move is a cut.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '../../e2e/fixtures'
import { accountProject } from '../../e2e/support/accountProjects'
import { parsePlan } from '../../src/domain/plan/migrations'
import { isFreeAt, walkTowards, walkWorld } from '../../src/domain/scene/walk'
import type { Locator, Page } from '@playwright/test'
import type { PlanDocument } from '../../src/domain/plan/schema'
import type { Point } from '../../src/domain/geometry/vec'

const OUT = process.env.WALK_SHOTS_OUT ?? ''
const FILES = (process.env.WALK_PLANS ?? '').split(',').filter(Boolean)
const EYE = 1.6
const HALF_FOV = (35 * Math.PI) / 180
const LOOK_DOWN = (15 * Math.PI) / 180

interface Shot {
  file: string
  status: string
  at: string
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

async function poseOf(model: Locator) {
  return {
    x: Number(await model.getAttribute('data-walk-x')),
    y: Number(await model.getAttribute('data-walk-y')),
    heading: Number(await model.getAttribute('data-walk-heading')),
  }
}

/** A free point of the plan farther than 1.5 m (looking 15° down, the nearest floor shown is 1.34 m ahead) that a straight walk from `from` stops short of, narrowly. */
function narrowTarget(plan: PlanDocument, from: Point): Point | null {
  const world = walkWorld(plan)
  for (const room of plan.rooms) {
    const xs = room.points.map((p) => p.x)
    const ys = room.points.map((p) => p.y)
    for (let x = Math.min(...xs) + 100; x < Math.max(...xs); x += 200)
      for (let y = Math.min(...ys) + 100; y < Math.max(...ys); y += 200) {
        const to = { x, y }
        if (Math.hypot(x - from.x, y - from.y) < 1500) continue
        if (!isFreeAt(world, to)) continue
        if (walkTowards(world, from, to).stop?.kind === 'narrow') return to
      }
  }
  return null
}

/** Turns to face `to` with the arrow keys, looks 15° down (Page Down), then clicks the floor there. */
async function walkTo(page: Page, model: Locator, to: Point) {
  const pose = await poseOf(model)
  const want = (Math.atan2(to.y - pose.y, to.x - pose.x) * 180) / Math.PI
  let turn = ((((want - pose.heading) % 360) + 540) % 360) - 180
  const presses = Math.round(turn / 10)
  for (let i = 0; i < Math.abs(presses); i++)
    await page.keyboard.press(presses > 0 ? 'ArrowRight' : 'ArrowLeft')
  turn -= presses * 10
  await page.keyboard.press('PageDown')
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  const rad = (turn * Math.PI) / 180
  const ahead =
    (Math.hypot(to.x - pose.x, to.y - pose.y) / 1000) * Math.cos(rad)
  const aspect = box.width / box.height
  const x =
    box.width / 2 +
    (box.width / 2) * (Math.tan(rad) / (Math.tan(HALF_FOV) * aspect))
  const below = Math.atan(EYE / ahead) - LOOK_DOWN
  const y =
    box.height / 2 + (box.height / 2) * (Math.tan(below) / Math.tan(HALF_FOV))
  await page.mouse.click(box.x + x, box.y + y)
}

for (const path of FILES) {
  const stored = JSON.parse(readFileSync(path, 'utf8')) as {
    id: string
    name: string
    plan: unknown
  }
  const plan = parsePlan(stored.plan)
  const name = slug(stored.name)

  test.describe(stored.name, () => {
    test.use({
      account: 'signed-in',
      accountProjects: [
        {
          ...accountProject(stored.id, stored.name),
          plan: stored.plan as Record<string, unknown>,
        },
      ],
    })

    test(`walks through ${stored.name}`, async ({ page }) => {
      test.setTimeout(120_000)
      mkdirSync(OUT, { recursive: true })
      const shots: Shot[] = []
      const model = page.getByRole('application', {
        name: '3D view of the plan',
      })
      const status = page.getByTestId('walk-status')
      const shoot = async (label: string) => {
        await page.waitForTimeout(400)
        const file = `${name}-${label}.png`
        await page.screenshot({ path: `${OUT}/${file}` })
        const pose = await poseOf(model)
        shots.push({
          file,
          status: (await status.innerText()).replace(/\s+/g, ' '),
          at: `(${pose.x}, ${pose.y}) looking ${pose.heading}°`,
        })
      }

      await page.goto(`/projects/${stored.id}`)
      await expect(page.locator('canvas').first()).toBeVisible()
      await page
        .getByRole('group', { name: 'View' })
        .getByRole('button', { name: '3D' })
        .click()
      // The model as it is looked at from outside, before the walk.
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${OUT}/${name}-model.png` })
      await page.getByRole('button', { name: 'Walk' }).click()
      await expect(model).toHaveAttribute('data-walk-room', /./)
      await shoot('start')

      const goTo = page.getByLabel('Go to')
      const rooms = await goTo.locator('option').allInnerTexts()
      for (const room of rooms) {
        await goTo.selectOption({ label: room })
        await expect(model).toHaveAttribute('data-walk-room', room)
        await shoot(`go-to-${slug(room)}`)

        const pose = await poseOf(model)
        const target = narrowTarget(plan, pose)
        if (
          target &&
          !shots.some((shot) =>
            /-(narrow-from|towards-a-gap-from)-/.test(shot.file),
          )
        ) {
          await walkTo(page, model, target)
          await page.waitForTimeout(600)
          // Shot whatever the walk said, so a miss shows why.
          await shoot(
            /narrow/i.test(await status.innerText())
              ? `narrow-from-${slug(room)}`
              : `towards-a-gap-from-${slug(room)}`,
          )
        }
      }
      writeFileSync(`${OUT}/${name}.json`, JSON.stringify(shots, null, 2))
    })
  })
}
