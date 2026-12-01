import { expect, test } from './fixtures'

// Projects live in an account: the editor and the projects page need one.
test.use({ account: 'signed-in' })

test('says which version is running, in the shortcuts dialog', async ({
  page,
}) => {
  await page.goto('/editor')
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  // The commit the build was made from ("+" when files were changed since), and when.
  await expect(page.getByTestId('build-label')).toHaveText(
    /^Version [0-9a-f]{7,}\+?, built .*20\d\d/,
  )
})
