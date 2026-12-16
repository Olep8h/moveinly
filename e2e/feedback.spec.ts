import { ANN, expect, test } from './fixtures'
import { showLeftTab } from './support/editorPanels'
import { makePlanPng } from './support/png'
import { leavePage } from './support/visit'
import type { Page } from '@playwright/test'

/**
 * "Tell us what's missing": the dialog from the header's icon, the section on the account page,
 * the catalogue's "Nothing found? Tell us". The fixtures stand in for `/api/feedback*` and keep
 * every message sent (`feedbackSent`); the visitor is in Poland.
 */

const TITLE = "Tell us what's missing"

const dialogOf = (page: Page) => page.getByRole('dialog', { name: TITLE })

/** The focus has moved into the dialog (a moment after it shows): Escape is the dialog's then. */
async function expectFocusInside(page: Page) {
  await expect
    .poll(() =>
      dialogOf(page).evaluate((element) =>
        element.contains(document.activeElement),
      ),
    )
    .toBe(true)
}

/**
 * Opens the dialog from the header's icon, by the keyboard. The home page is a prerendered file:
 * a key pressed before the page is hydrated does nothing, so it is pressed again until it works.
 */
async function openFromHeader(page: Page) {
  const button = page.getByRole('button', { name: TITLE })
  await expect(async () => {
    await button.focus()
    await page.keyboard.press('Enter')
    await expect(dialogOf(page)).toBeVisible({ timeout: 1000 })
  }).toPass()
  return button
}

test.describe('signed in', () => {
  test.use({ account: 'signed-in' })

  test('the header icon opens the form in place; Escape closes it, back to the icon', async ({
    page,
  }) => {
    await page.goto('/')
    const button = await openFromHeader(page)
    const dialog = dialogOf(page)
    // The focus is in the dialog, not left behind on the page.
    await expectFocusInside(page)
    await expect(
      dialog.getByRole('group', { name: 'What is it about?' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(button).toBeFocused()
  })

  test('the topic "country" asks for the country, preselected from where the visitor is, and the shops', async ({
    page,
  }) => {
    await page.goto('/')
    await openFromHeader(page)
    const dialog = dialogOf(page)
    await expect(dialog.getByLabel('Your country')).toHaveCount(0)
    await dialog
      .getByRole('radio', { name: 'No products or shops from my country' })
      .check()
    const country = dialog.getByRole('combobox', { name: /Your country/ })
    await expect(country).toHaveValue('PL')
    await expect(country.locator('option:checked')).toHaveText('Poland')
    await expect(
      dialog.getByRole('textbox', { name: /Shops you buy from/ }),
    ).toBeVisible()
    await expect(
      dialog.getByRole('textbox', { name: 'What would you buy here?' }),
    ).toBeVisible()
    // Another topic has no country.
    await dialog.getByRole('radio', { name: 'I found a bug' }).check()
    await expect(country).toHaveCount(0)
  })

  test('sending shows the thank-you, and the message goes with what the form said it would', async ({
    page,
    feedbackSent,
    trackedEvents,
  }) => {
    await page.goto('/style')
    await openFromHeader(page)
    const dialog = dialogOf(page)
    await dialog
      .getByRole('radio', { name: 'No products or shops from my country' })
      .check()
    await dialog
      .getByRole('textbox', { name: /Shops you buy from/ })
      .fill('IKEA, Agata')
    await dialog
      .getByRole('textbox', { name: 'What would you buy here?' })
      .fill('Sofas from IKEA Poland, please.')
    await expect(dialog.getByRole('textbox', { name: /Reply to/ })).toHaveValue(
      ANN.email,
    )
    await dialog.getByLabel(/Screenshot/).setInputFiles({
      name: 'plan.png',
      mimeType: 'image/png',
      buffer: makePlanPng(40, 30),
    })
    await expect(
      dialog.getByRole('img', { name: 'The screenshot you chose' }),
    ).toBeVisible()
    // What will be sent is shown before sending.
    await expect(dialog.getByText('What will be sent with it')).toBeVisible()
    await expect(dialog.getByRole('definition').first()).toHaveText('/style')

    await dialog.getByRole('button', { name: 'Send' }).click()
    const thanks = dialog.getByRole('status').filter({
      hasText: 'Thank you, it is with us',
    })
    await expect(thanks).toBeVisible()
    await expect(thanks).toContainText(ANN.email)
    await expect(thanks).toBeFocused()

    expect(feedbackSent).toHaveLength(1)
    const [sent] = feedbackSent
    expect(sent.data).toMatchObject({
      topic: 'country',
      country: 'PL',
      shops: 'IKEA, Agata',
      message: 'Sofas from IKEA Poland, please.',
      replyEmail: ANN.email,
      page: '/style',
      locale: 'en',
    })
    expect(sent.data.width).toBeGreaterThan(0)
    expect(sent.data.dpr).toBeGreaterThan(0)
    expect(typeof sent.data.build).toBe('string')
    expect(sent.screenshot).toMatchObject({
      name: 'plan.png',
      type: 'image/png',
    })
    expect(sent.token).toBeNull()
    // The funnel's step, once the message is stored.
    await leavePage(page)
    await expect
      .poll(() => trackedEvents.filter((name) => name === 'feedback_sent'))
      .toEqual(['feedback_sent'])

    // "Send another" starts afresh; "Back to where you were" closes the dialog.
    await thanks.getByRole('button', { name: 'Send another' }).click()
    await expect(
      dialog.getByRole('textbox', { name: 'What would you buy here?' }),
    ).toHaveValue('')
    await dialog.getByRole('button', { name: 'Back to where you were' }).click()
    await expect(dialog).toBeHidden()
  })

  test.describe('when the server cannot take it', () => {
    test.use({ feedbackAnswer: { status: 503, name: 'unavailable' } })

    test('the error says so, keeps the text, and "Try again" sends it', async ({
      page,
      trackedEvents,
    }) => {
      await page.goto('/')
      await openFromHeader(page)
      const dialog = dialogOf(page)
      await dialog.getByRole('radio', { name: 'I found a bug' }).check()
      const message = dialog.getByRole('textbox', {
        name: 'What happened, and what did you expect?',
      })
      await message.fill('The plan does not save.')
      await dialog.getByRole('button', { name: 'Send' }).click()
      await expect(dialog.getByRole('alert')).toHaveText(
        'It could not be sent. Your text is kept.',
      )
      await expect(message).toHaveValue('The plan does not save.')
      // Nothing stored, so no funnel step.
      await leavePage(page)
      expect(trackedEvents).not.toContain('feedback_sent')

      await page.route('**/api/feedback', (route) =>
        route.fulfill({ status: 201, json: { status: 'ok' } }),
      )
      await dialog.getByRole('button', { name: 'Try again' }).click()
      await expect(
        dialog.getByRole('status').filter({ hasText: 'Thank you' }),
      ).toBeVisible()
    })
  })

  test('the form asks for a topic and a message before sending', async ({
    page,
    feedbackSent,
  }) => {
    await page.goto('/')
    await openFromHeader(page)
    const dialog = dialogOf(page)
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(dialog.getByText('Choose what it is about.')).toBeVisible()
    await expect(dialog.getByText('Write a few words.')).toBeVisible()
    await expect(dialog.getByRole('radio').first()).toBeFocused()
    expect(feedbackSent).toHaveLength(0)
  })

  test('"Nothing found? Tell us" opens the form with the topic picked by what was searched', async ({
    page,
  }) => {
    await page.route('**/api/catalogue', (route) =>
      route.fulfill({
        json: { status: 'ok', market: 'cz', results: [], nextCursor: null },
      }),
    )
    // Nothing of the kind in the market at all: the shops of the country are missing.
    await page.goto('/catalog')
    const link = page.getByRole('button', { name: 'Nothing found? Tell us' })
    await link.click()
    const dialog = dialogOf(page)
    await expect(
      dialog.getByRole('radio', {
        name: 'No products or shops from my country',
      }),
    ).toBeChecked()
    await expectFocusInside(page)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(link).toBeFocused()

    // Nothing with these filters: a kind or a function is missing.
    await page.goto('/catalog?minPrice=100')
    await page.getByRole('button', { name: 'Nothing found? Tell us' }).click()
    await expect(
      dialog.getByRole('radio', {
        name: 'A kind of furniture or a function is missing',
      }),
    ).toBeChecked()
  })

  test('in the editor: the bar’s icon from 1280 px, the "Project" tab under it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/editor')
    await expect(page).toHaveURL(/\/projects\/[\w-]+$/)
    const icon = page.getByRole('banner').getByRole('button', { name: TITLE })
    await icon.click()
    await expectFocusInside(page)
    await page.keyboard.press('Escape')
    await expect(icon).toBeFocused()

    await page.setViewportSize({ width: 1024, height: 800 })
    await expect(icon).toBeHidden()
    const tab = await showLeftTab(page, 'Project')
    const link = tab.getByRole('button', { name: TITLE })
    await link.click()
    await expectFocusInside(page)
    await page.keyboard.press('Escape')
    await expect(link).toBeFocused()
  })

  test('the account page holds the same form', async ({
    page,
    feedbackSent,
  }) => {
    await page.goto('/account')
    const section = page.getByRole('region', { name: TITLE })
    await expect(section).toBeVisible()
    await expect(
      section.getByRole('textbox', { name: /Reply to/ }),
    ).toHaveValue(ANN.email)
    await section.getByRole('radio', { name: 'Something else' }).check()
    await section
      .getByRole('textbox', { name: 'Your message' })
      .fill('Love it.')
    await section.getByRole('button', { name: 'Send' }).click()
    await expect(
      section.getByRole('status').filter({ hasText: 'Thank you' }),
    ).toBeVisible()
    expect(feedbackSent[0].data).toMatchObject({
      topic: 'other',
      page: '/account',
    })
  })

  test('in Czech on /cs/account', async ({ page }) => {
    await page.goto('/cs/account')
    const section = page.getByRole('region', { name: 'Napište nám, co chybí' })
    await expect(section).toBeVisible()
    await section
      .getByRole('radio', { name: 'Chybí zboží nebo obchody z mé země' })
      .check()
    const country = section.getByRole('combobox', { name: /Vaše země/ })
    await expect(country.locator('option:checked')).toHaveText('Polsko')
    await expect(
      section.getByText('Co se odešle spolu se zprávou'),
    ).toBeVisible()
    await expect(section.getByRole('button', { name: 'Odeslat' })).toBeVisible()
  })
})

test.describe('a guest', () => {
  test('passes the check and must give an address to answer to', async ({
    page,
    feedbackSent,
  }) => {
    await page.goto('/')
    await openFromHeader(page)
    const dialog = dialogOf(page)
    await expect(dialog.getByTestId('turnstile')).toBeAttached()
    const reply = dialog.getByRole('textbox', { name: /Reply to/ })
    await expect(reply).toHaveValue('')
    await expect(dialog.getByText('(required)')).toBeVisible()

    await dialog.getByRole('radio', { name: 'I found a bug' }).check()
    await dialog
      .getByRole('textbox', { name: 'What happened, and what did you expect?' })
      .fill('I cannot sign in.')
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(
      dialog.getByText('Write the address we can answer to.'),
    ).toBeVisible()
    await expect(reply).toBeFocused()
    expect(feedbackSent).toHaveLength(0)

    await reply.fill('guest@example.com')
    await dialog.getByRole('button', { name: 'Send' }).click()
    await expect(
      dialog.getByRole('status').filter({ hasText: 'guest@example.com' }),
    ).toBeVisible()
    expect(feedbackSent[0].data).toMatchObject({
      topic: 'bug',
      replyEmail: 'guest@example.com',
    })
  })
})
