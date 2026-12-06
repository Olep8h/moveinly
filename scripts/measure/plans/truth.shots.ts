// Opens every truth project of the dataset in the editor and keeps a picture of it, and checks that the
// editor took every room (an import repairs or leaves out what cannot be on a plan).
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '../../../e2e/fixtures'
import { showLeftTab } from '../../../e2e/support/editorPanels'

test.use({ account: 'signed-in' })

const dataset = process.env.MEASURE_DATASET
if (!dataset) throw new Error('MEASURE_DATASET is not set')
const folder = join(dataset, 'editor')

test('every truth opens in the editor with all its rooms', async ({ page }) => {
  test.setTimeout(240_000)
  const files = (await readdir(folder))
    .filter((f) => f.endsWith('.moveinly.json'))
    .sort()
  for (const file of files) {
    const id = file.replace('.moveinly.json', '')
    const text = await readFile(join(folder, file), 'utf8')
    const expected = (JSON.parse(text) as { plan: { rooms: unknown[] } }).plan
      .rooms.length
    await page.goto('/projects')
    await page
      .getByTestId('project-file-input')
      .setInputFiles({
        name: file,
        mimeType: 'application/json',
        buffer: Buffer.from(text),
      })
    await expect(
      page.getByRole('textbox', { name: 'Project name' }),
    ).toHaveValue(`Truth ${id}`)
    const project = await showLeftTab(page, 'Project')
    const list = project.getByRole('region', { name: 'Rooms' })
    await expect(list.getByRole('listitem')).toHaveCount(expected)
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(folder, `${id}.editor.png`) })
  }
})
