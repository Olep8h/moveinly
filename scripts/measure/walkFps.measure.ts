// Frames a second of the 3D view on the large test flat (`largeApartment`), for the walk's slice 2
// budget (docs/superpowers/specs/2026-12-05-walkthrough-design.md: 60 on a desktop, 30 on a mid
// tablet). Not part of the e2e suite. Against the build on E2E_PORT:
//   CLOUDFLARE_ENV=preview pnpm build
//   E2E_PORT=3112 CI=1 pnpm exec playwright test -c scripts/measure/playwright.config.ts walkFps.measure.ts
// It prints the GPU the browser drew with: headless Chromium may draw in software, so compare runs
// on one machine (before and after), not with a device. A slower machine, roughly: WALK_FPS_CPU=4
// (Chromium's CPU slowdown) and WALK_FPS_DPR=2 (a tablet's sharp screen draws four times the pixels).
import { expect, test } from '../../e2e/fixtures'
import { accountProject } from '../../e2e/support/accountProjects'
import { largeApartment } from '../../src/domain/plan/apartment.fixture'
import type { Page } from '@playwright/test'

const FLAT = {
  ...accountProject('6f0d3c2a-1b4e-4c5d-8e9f-0a1b2c3d4e5f', 'Large flat'),
  plan: largeApartment(1) as unknown as Record<string, unknown>,
}

test.use({
  account: 'signed-in',
  accountProjects: [FLAT],
  launchOptions: { args: ['--enable-gpu', '--ignore-gpu-blocklist'] },
  deviceScaleFactor: Number(process.env.WALK_FPS_DPR ?? 1),
})

const CPU_SLOWDOWN = Number(process.env.WALK_FPS_CPU ?? 1)

/** Frames drawn in `ms` while something keeps the view moving: frames a second and the slowest 5%. */
async function frameRate(page: Page, ms: number) {
  return page.evaluate(async (span) => {
    const stamps: number[] = []
    await new Promise<void>((done) => {
      const start = performance.now()
      const tick = (now: number) => {
        stamps.push(now)
        if (now - start < span) requestAnimationFrame(tick)
        else done()
      }
      requestAnimationFrame(tick)
    })
    const gaps = stamps
      .slice(1)
      .map((at, i) => at - stamps[i])
      .sort((a, b) => a - b)
    const fps = (gaps.length / (stamps[stamps.length - 1] - stamps[0])) * 1000
    return {
      fps: Math.round(fps * 10) / 10,
      p95Ms: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10,
    }
  }, ms)
}

test('frames a second on the large flat', async ({ page }) => {
  if (CPU_SLOWDOWN > 1) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
  }
  await page.goto(`/projects/${FLAT.id}`)
  await expect(page.locator('canvas').first()).toBeVisible()
  await page
    .getByRole('group', { name: 'View' })
    .getByRole('button', { name: '3D' })
    .click()
  const model = page.getByRole('application', { name: '3D view of the plan' })
  await expect(model.locator('canvas')).toBeVisible()
  await page.waitForTimeout(2000)
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return info && gl
      ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
      : 'unknown'
  })

  // The model, turned by a drag the whole time.
  const box = await model.boundingBox()
  if (!box) throw new Error('no model')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  const dragging = (async () => {
    for (let i = 0; i < 120; i++)
      await page.mouse.move(
        box.x + box.width / 2 + (i % 40) * 5,
        box.y + box.height / 2,
      )
  })()
  const modelRate = await frameRate(page, 3000)
  await dragging
  await page.mouse.up()

  // Walking: turning on the spot with a held key draws every frame.
  await page.getByRole('button', { name: 'Walk' }).click()
  await expect(model).toHaveAttribute('data-walk-room', /./, {
    timeout: 15_000,
  })
  await page.waitForTimeout(1500)
  await model.focus()
  await page.keyboard.down('ArrowLeft')
  const walkRate = await frameRate(page, 4000)
  await page.keyboard.up('ArrowLeft')

  console.log(
    JSON.stringify({
      gpu,
      cpu: CPU_SLOWDOWN,
      dpr: Number(process.env.WALK_FPS_DPR ?? 1),
      model: modelRate,
      walk: walkRate,
    }),
  )
})
