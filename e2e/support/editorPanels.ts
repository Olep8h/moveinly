import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Selects the left panel's tab by its visible name (when it is not selected) and returns its tab
 * panel. Below 1024 px the panel is first shown when it is folded.
 */
export async function showLeftTab(page: Page, name: string): Promise<Locator> {
  const tab = page.getByRole('tab', { name, exact: true })
  if (!(await tab.isVisible())) {
    await page
      .getByRole('button', {
        name: /^(Show furniture|Show project|Zobrazit nábytek|Zobrazit projekt)$/,
      })
      .click()
  }
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  const panel = page.getByRole('tabpanel', { name, exact: true })
  await expect(panel).toBeVisible()
  return panel
}
