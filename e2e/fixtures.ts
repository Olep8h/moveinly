import { test as base, expect } from '@playwright/test'
import { answerProjects } from './support/accountProjects'
import { answerAiAccess } from './support/aiAccess'
import { answerPlanDrafts, planDraftsOff } from './support/planDrafts'
import {
  answerAsNobody,
  answerAsOwner,
  sampleAiRequests,
  sampleAiAttempts,
  sampleMessages,
} from './support/admin'
import { answerFeedback } from './support/feedback'
import { makePlanPng } from './support/png'
import type { AccountProject } from './support/accountProjects'
import type { AdminState } from './support/admin'
import type { GuestVisit } from './support/visit'
import type { AiAccessState } from './support/aiAccess'
import type { PlanDraftsState } from './support/planDrafts'
import type { FeedbackAnswer, SentFeedback } from './support/feedback'

/** The account the `signed-in` option signs in. */
export const ANN = { id: 'user-1', name: 'Ann', email: 'ann@example.com' }

/**
 * The tests never talk to the real auth service. By default nobody is signed in; with
 * `test.use({ account: 'signed-in' })` Ann is, without a taste profile (projects live in an
 * account: the editor and the projects page need one). A test that needs another session
 * registers its own routes for `/api/auth/**` and `/api/taste`, which take precedence.
 * Nor to the account's projects: every account can be reached, Ann's holds `accountProjects`
 * (none by default, any other account none), and none takes writes (see `answerProjects`).
 * Nor to the feedback form's server: the visitor is in `visitorCountry`, a message is answered
 * with `feedbackAnswer` (taken by default), and every message sent is kept in `feedbackSent`.
 * Nor to the owner's API: `/api/admin/**` is "not found", as the server answers anyone but the
 * owner; with `test.use({ admin: 'owner' })` it answers as the owner, from `adminState`
 * (the sample messages; the test may read what was marked done).
 * Nor to "Plan from a picture" access: `aiAccess` holds the signed-in account's state (none by
 * default) and the requests the page sent; the owner's list of requests is in `adminState`.
 * Nor to "Plan from a picture" itself (`/api/plan-drafts**`, S2): `planDrafts` holds the switch
 * (off by default, so no entry shows), how a reading ends, and what the page sent (`planDrafts.ts`).
 * Nor to the funnel's events: `trackedEvents` holds the name of every event the pages sent, in
 * order (a spec checks that a step is sent once), and closing an account removes nothing real.
 * `guestVisits` holds what the pages reported of visits without an account. Both go out as a page is
 * left: `leavePage` (`support/visit.ts`) says so to a page that stays open.
 */
export const test = base.extend<{
  account: 'signed-out' | 'signed-in'
  accountProjects: AccountProject[]
  visitorCountry: string | null
  feedbackAnswer: FeedbackAnswer
  feedbackSent: SentFeedback[]
  admin: 'nobody' | 'owner'
  adminState: AdminState
  aiAccess: AiAccessState
  planDrafts: PlanDraftsState
  trackedEvents: string[]
  guestVisits: GuestVisit[]
  stubs: undefined
}>({
  account: ['signed-out', { option: true }],
  accountProjects: [[], { option: true }],
  visitorCountry: ['PL', { option: true }],
  feedbackAnswer: [{ status: 201, name: 'ok' }, { option: true }],
  // eslint-disable-next-line no-empty-pattern -- Playwright reads a fixture's dependencies from this pattern.
  feedbackSent: async ({}, use) => {
    await use([])
  },
  admin: ['nobody', { option: true }],
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture's dependencies from this pattern.
  adminState: async ({}, use) => {
    await use({
      messages: sampleMessages(),
      marked: [],
      aiRequests: sampleAiRequests(),
      aiDecisions: [],
      aiAttempts: sampleAiAttempts(),
    })
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture's dependencies from this pattern.
  aiAccess: async ({}, use) => {
    await use({ access: null, requested: [], removed: 0 })
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture's dependencies from this pattern.
  planDrafts: async ({}, use) => {
    await use(planDraftsOff())
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture's dependencies from this pattern.
  trackedEvents: async ({}, use) => {
    await use([])
  },
  // eslint-disable-next-line no-empty-pattern -- Playwright reads the fixture's dependencies from this pattern.
  guestVisits: async ({}, use) => {
    await use([])
  },
  stubs: [
    // On the context, so that every tab of a test has them; a page's own routes come first.
    async (
      {
        context,
        account,
        accountProjects,
        visitorCountry,
        feedbackAnswer,
        feedbackSent,
        admin,
        adminState,
        aiAccess,
        planDrafts,
        trackedEvents,
        guestVisits,
      },
      use,
    ) => {
      const isSignedIn = account === 'signed-in'
      await context.route('**/api/auth/**', (route) =>
        route.request().url().endsWith('/get-session')
          ? route.fulfill({
              json: isSignedIn ? { user: ANN, session: {} } : null,
            })
          : route.fulfill({ status: 503, json: { code: 'AUTH_UNAVAILABLE' } }),
      )
      // Nor to the account's projects (the server function; any other one goes on).
      await context.route('**/_serverFn/**', (route) =>
        answerProjects(route, (ownerId) =>
          ownerId === ANN.id ? accountProjects : [],
        ),
      )
      // Nor to the storage of plan images.
      await context.route('**/api/images/**', (route) =>
        route.fulfill({ status: 404, json: { status: 'not-found' } }),
      )
      // Nor to the taste profile: nobody is signed in, or Ann has none.
      await context.route('**/api/taste**', (route) =>
        isSignedIn
          ? route.fulfill({ json: { status: 'ok', taste: null } })
          : route.fulfill({ status: 401, json: { status: 'signed-out' } }),
      )
      // Nor to the account's settings: the getting-started list starts with nothing ticked.
      await context.route('**/api/account/getting-started', (route) =>
        isSignedIn
          ? route.fulfill({
              json: {
                status: 'ok',
                dismissed: false,
                choseFromCatalogue: false,
                // Nor is the editor's first-run tour in the way.
                tourSeen: true,
              },
            })
          : route.fulfill({ status: 401, json: { status: 'signed-out' } }),
      )
      // Nor to the catalogue's country: none chosen, the visitor is in Czechia. Only a signed-in
      // page asks (the account page of a test with its own sign-in too), so it always answers.
      await context.route('**/api/catalogue/market', (route) =>
        route.fulfill({
          json: { status: 'ok', market: null, visitorMarket: 'cz' },
        }),
      )
      // Nor to the feedback form's server (the message and the visitor's country).
      await context.route('**/api/feedback**', (route) =>
        answerFeedback(route, {
          country: visitorCountry,
          answer: feedbackAnswer,
          sent: feedbackSent,
        }),
      )
      // Nor to "Plan from a picture" access.
      await context.route('**/api/plan-drafts**', (route) =>
        answerPlanDrafts(route, planDrafts, aiAccess),
      )
      await context.route('**/api/ai-access', (route) =>
        answerAiAccess(route, aiAccess),
      )
      // Nor to the owner's API: "not found", unless the test is the owner.
      await context.route('**/api/admin/**', (route) =>
        admin === 'owner'
          ? answerAsOwner(route, adminState)
          : answerAsNobody(route),
      )
      // Nor to the funnel's events: each one sent is noted by name; removing them always works.
      await context.route('**/api/events', (route) => {
        const request = route.request()
        if (request.method() === 'POST') {
          const body = request.postDataJSON() as { names?: string[] } | null
          trackedEvents.push(...(body?.names ?? []))
        }
        return route.fulfill({ json: { status: 'ok' } })
      })
      // Nor to the counter of visits without an account: each request is noted.
      await context.route('**/api/events/guest', (route) => {
        const visit = route.request().postDataJSON() as GuestVisit | null
        if (visit) guestVisits.push(visit)
        return route.fulfill({ status: 204 })
      })
      // Nor to the removal of the account's feedback messages.
      await context.route('**/api/feedback/mine', (route) =>
        route.fulfill({ json: { status: 'ok', removed: 0 } }),
      )
      // Nor to the shops' picture servers: our Worker's copy of a product picture is a small PNG.
      const picture = makePlanPng(80, 60)
      await context.route('**/api/product-image?**', (route) =>
        route.fulfill({
          contentType: 'image/png',
          headers: { 'cache-control': 'public, max-age=604800' },
          body: picture,
        }),
      )
      // Nor to Cloudflare's check that a person is at the form: the forms must work without it.
      await context.route('https://challenges.cloudflare.com/**', (route) =>
        route.abort(),
      )
      await use(undefined)
    },
    { auto: true },
  ],
})

export { expect }
