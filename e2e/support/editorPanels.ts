import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const SHOW_LEFT_PANEL =
  /^(Show furniture|Show project|Zobrazit nábytek|Zobrazit projekt)$/

/**
 * Selects the left panel's tab by its visible name (when it is not selected) and returns its tab
 * panel. Below 1024 px the panel is first shown when it is folded.
 */
export async function showLeftTab(page: Page, name: string): Promise<Locator> {
  const tab = page.getByRole('tab', { name, exact: true })
  const show = page.getByRole('button', { name: SHOW_LEFT_PANEL })
  // The page may still be coming: wait for the tab or, the panel folded, its show button.
  await expect(tab.or(show).filter({ visible: true })).toHaveCount(1)
  if (await show.isVisible()) await show.click()
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click()
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  const panel = page.getByRole('tabpanel', { name, exact: true })
  await expect(panel).toBeVisible()
  return panel
}

/** Opens a room of the furniture list (the "Furniture" tab) when it is folded. */
export async function openFurnitureRoom(page: Page, room: string) {
  const heading = page
    .getByRole('tabpanel', { name: 'Furniture', exact: true })
    .getByRole('button', { name: room, exact: true })
  if ((await heading.getAttribute('aria-expanded')) !== 'true')
    await heading.click()
  await expect(heading).toHaveAttribute('aria-expanded', 'true')
}
